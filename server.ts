import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { z } from 'zod';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };
import { submitMetaCampaign } from './server/integrations/metaAds.ts';
import {
  getGoogleAdsStatus,
  getYouTubeAdsStatus,
} from './server/integrations/providers.ts';
import {
  disconnectProvider,
  getIdempotentOrder,
  hasProcessedPayment,
  isSafePublicUrl,
  markPaymentProcessed,
  resolvePublicField,
  resolveSecret,
  saveIdempotentOrder,
  saveProviderConfig,
  updateProviderTestResult,
  type ProviderId,
} from './server/lib/vault.ts';
import {
  changeOwnerPassword,
  clearFailedLogins,
  getAdminAuthStatus,
  getLockoutRemainingMs,
  getOwnerEmail,
  getSecurityEvents,
  issueAdminSession,
  recordSecurityEvent,
  recoverOwnerPassword,
  registerFailedLogin,
  revokeAdminSession,
  revokeAllAdminSessions,
  safeEqualString,
  setupInitialOwnerAdmin,
  verifyAdminSession,
  verifyOwnerCredentials,
} from './server/lib/adminAuth.ts';
import {
  checkOtpCooldown,
  getLoginPolicy,
  markOtpSent,
  saveLoginPolicy,
} from './server/lib/authSettings.ts';
import {
  getAllIntegrationsView,
  testGoogleAdsConnection,
  testMetaConnection,
  testOtpConnection,
  testRazorpayConnection,
  testSmtpConnection,
  testYouTubeConnection,
} from './server/integrations/testers.ts';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';
const DEFAULT_ADMIN_EMAIL = 'veoe2795@gmail.com';

function resolveFirebaseProjectId(): string {
  if (process.env.FIREBASE_PROJECT_ID?.trim()) {
    return process.env.FIREBASE_PROJECT_ID.trim();
  }
  try {
    const firebaseJsPath = path.resolve(process.cwd(), 'src', 'firebase', 'firebase.js');
    if (fs.existsSync(firebaseJsPath)) {
      const content = fs.readFileSync(firebaseJsPath, 'utf8');
      const envMatch = content.match(/projectId\s*:\s*[^|]*\|\|\s*['"]([a-z0-9-]+)['"]/);
      if (envMatch?.[1]) return envMatch[1];
      const directMatch = content.match(/projectId\s*:\s*['"]([a-z0-9-]+)['"]/);
      if (directMatch?.[1]) return directMatch[1];
    }
  } catch {
    // Fall back safely to config file
  }
  return firebaseConfig.projectId;
}

const FIREBASE_PROJECT_ID = resolveFirebaseProjectId();

// Initialize Firebase Admin ONLY for zero-IAM cryptographic verifyIdToken()
const adminApp = getApps().length
  ? getApp()
  : initializeApp({
      projectId: FIREBASE_PROJECT_ID,
    });
const adminAuth = getAuth(adminApp);

interface AuthedRequest extends Request {
  authUser?: DecodedIdToken;
  adminActor?: { email: string; via: 'owner_session' | 'firebase_owner'; token?: string };
  rawBody?: Buffer;
}

const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.mp4', '.webm', '.mov']);
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);

const uploadStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : '';
    cb(null, `${crypto.randomUUID()}${safeExt}`);
  },
});

const upload = multer({
  storage: uploadStorage,
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(file.mimetype) || !ALLOWED_EXTENSIONS.has(ext)) {
      cb(new Error('Unsupported file format. Upload JPG, PNG, WebP, GIF, MP4, WebM, or MOV.'));
      return;
    }
    cb(null, true);
  },
});

const app = express();
app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    frameguard: false,
  }),
);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      const allowed = new Set<string>(['http://localhost:3000', 'http://127.0.0.1:3000']);
      if (process.env.APP_URL) allowed.add(process.env.APP_URL.replace(/\/$/, ''));
      if (origin.endsWith('.run.app') || allowed.has(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  }),
);

app.use(
  express.json({
    limit: '2mb',
    verify: (req: AuthedRequest, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 240,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please try again in a few minutes.' },
});

const strictLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Rate limit reached for sensitive action. Please try again later.' },
});

const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 12,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many Admin login attempts. Please wait 15 minutes before retrying.' },
});

app.use('/api', apiLimiter);

function getClientIp(req: Request): string {
  return String(req.headers['x-forwarded-for'] || req.ip || 'unknown').split(',')[0].trim();
}

function extractBearer(req: Request): string {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return '';
  return header.slice('Bearer '.length).trim();
}

// ---------- Auth Middleware ----------
async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = extractBearer(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in first.' });
    return;
  }
  try {
    req.authUser = await adminAuth.verifyIdToken(token);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired session. Please sign in again.' });
  }
}

async function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = extractBearer(req);
  if (!token) {
    res.status(401).json({ error: 'Administrator sign-in required.' });
    return;
  }

  // Path 1: Dedicated Owner Admin server-side session token (scrypt password verified)
  if (token.startsWith('ksa_')) {
    const sess = verifyAdminSession(token);
    if (!sess) {
      res.status(401).json({ error: 'Admin session expired or revoked. Please log in again.' });
      return;
    }
    req.adminActor = { email: sess.email, via: 'owner_session', token };
    next();
    return;
  }

  // Path 2: Verified Firebase ID token matching owner email
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const ownerEmail = getOwnerEmail(DEFAULT_ADMIN_EMAIL);
    if (decoded.email_verified && decoded.email?.toLowerCase() === ownerEmail.toLowerCase()) {
      req.authUser = decoded;
      req.adminActor = { email: decoded.email, via: 'firebase_owner' };
      next();
      return;
    }
  } catch {
    // Fall through to 403/401
  }

  res.status(403).json({ error: 'Owner administrator access required.' });
}

// ---------- Health & Public Capabilities ----------
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'klik-ads-backend',
    timestamp: new Date().toISOString(),
  });
});

function buildPublicCapabilities() {
  const rzpKeyId = resolvePublicField('razorpay', 'keyId', 'RAZORPAY_KEY_ID');
  const rzpSecret = resolveSecret('razorpay', 'keySecret', 'RAZORPAY_KEY_SECRET');
  const rzpMode = resolvePublicField('razorpay', 'mode', 'RAZORPAY_MODE', 'test');
  const otpKey = resolveSecret('otp', 'apiKey', 'OTP_API_KEY');
  const otpProvider = resolvePublicField('otp', 'provider', 'OTP_PROVIDER');
  const policy = getLoginPolicy();
  return {
    razorpayConfigured: Boolean(rzpKeyId && rzpSecret),
    razorpayKeyId: rzpKeyId && rzpSecret ? rzpKeyId : null,
    razorpayMode: rzpMode === 'live' ? 'live' : 'test',
    otpProviderConfigured: Boolean(otpKey && otpProvider),
    otpEnabled: policy.otpLoginEnabled && Boolean(otpKey && otpProvider),
    emailLoginEnabled: policy.emailLoginEnabled,
    otpLoginEnabled: policy.otpLoginEnabled,
    googleLoginEnabled: policy.googleLoginEnabled,
    otpResendCooldownSeconds: policy.otpResendCooldownSeconds,
  };
}

app.get('/api/integrations/public-capabilities', (_req, res) => {
  res.json(buildPublicCapabilities());
});

app.get('/api/auth/capabilities', (_req, res) => {
  res.json(buildPublicCapabilities());
});

app.post('/api/auth/check-email-login', (_req, res) => {
  const policy = getLoginPolicy();
  if (!policy.emailLoginEnabled) {
    res.status(403).json({
      allowed: false,
      error: 'Email/password login is currently disabled by the administrator. Please use the enabled sign-in method.',
    });
    return;
  }
  res.json({ allowed: true });
});

// ---------- Private Owner Admin Authentication ----------
app.get('/api/admin/auth/status', (_req, res) => {
  res.json(getAdminAuthStatus(DEFAULT_ADMIN_EMAIL));
});

const adminSetupSchema = z.object({
  email: z.string().email().max(160),
  password: z.string().min(10).max(160),
});

app.post('/api/admin/auth/setup', adminLoginLimiter, (req: Request, res: Response) => {
  const parsed = adminSetupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide a valid owner email and strong password (min 10 characters, upper/lower case, and a number).' });
    return;
  }
  const result = setupInitialOwnerAdmin(parsed.data.email, parsed.data.password, getClientIp(req));
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.status(201).json({
    ok: true,
    token: result.token,
    expiresAt: result.expiresAt,
    email: result.email,
  });
});

const adminLoginSchema = z.object({
  email: z.string().email().max(160),
  password: z.string().min(1).max(160),
});

app.post('/api/admin/auth/login', adminLoginLimiter, (req: Request, res: Response) => {
  const ip = getClientIp(req);
  const parsed = adminLoginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter your owner email and password.' });
    return;
  }

  const lockKey = `${ip}:${parsed.data.email.trim().toLowerCase()}`;
  const remainingMs = getLockoutRemainingMs(lockKey);
  if (remainingMs > 0) {
    const mins = Math.ceil(remainingMs / 60000);
    res.status(429).json({
      error: `Account temporarily locked due to repeated failed attempts. Retry in ${mins} minute(s).`,
    });
    return;
  }

  const ok = verifyOwnerCredentials(parsed.data.email, parsed.data.password, DEFAULT_ADMIN_EMAIL);
  if (!ok) {
    const tracker = registerFailedLogin(lockKey);
    recordSecurityEvent(
      tracker.locked ? 'ADMIN_LOGIN_LOCKOUT' : 'ADMIN_LOGIN_FAILED',
      parsed.data.email.trim().toLowerCase(),
      ip,
      tracker.locked ? 'Locked for 15 minutes after 5 failed attempts' : `${tracker.attemptsLeft} attempts left`,
    );
    res.status(401).json({
      error: tracker.locked
        ? 'Too many failed attempts. Admin login locked for 15 minutes.'
        : `Invalid owner email or password. ${tracker.attemptsLeft} attempt(s) remaining before lockout.`,
    });
    return;
  }

  clearFailedLogins(lockKey);
  const email = parsed.data.email.trim().toLowerCase();
  const sess = issueAdminSession(email, ip);
  recordSecurityEvent('ADMIN_LOGIN_SUCCESS', email, ip, 'Owner session issued');
  res.json({ ok: true, token: sess.token, expiresAt: sess.expiresAt, email: sess.email });
});

app.post('/api/admin/auth/logout', (req: Request, res: Response) => {
  const token = extractBearer(req);
  if (token.startsWith('ksa_')) {
    const sess = verifyAdminSession(token);
    revokeAdminSession(token);
    if (sess) recordSecurityEvent('ADMIN_LOGOUT', sess.email, getClientIp(req), 'Session revoked');
  }
  res.json({ ok: true });
});

app.get('/api/admin/auth/me', requireAdmin, (req: AuthedRequest, res: Response) => {
  res.json({
    ok: true,
    email: req.adminActor?.email,
    via: req.adminActor?.via,
    status: getAdminAuthStatus(DEFAULT_ADMIN_EMAIL),
  });
});

const changePassSchema = z.object({
  currentPassword: z.string().min(1).max(160),
  newPassword: z.string().min(10).max(160),
});

app.post('/api/admin/auth/change-password', strictLimiter, requireAdmin, (req: AuthedRequest, res: Response) => {
  const parsed = changePassSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide current password and a strong new password (10+ chars, upper/lower case, number).' });
    return;
  }
  const result = changeOwnerPassword(
    parsed.data.currentPassword,
    parsed.data.newPassword,
    req.adminActor?.email || 'owner',
    getClientIp(req),
    req.adminActor?.token,
  );
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json({ ok: true, message: 'Admin password updated successfully. Other active sessions were revoked.' });
});

app.post('/api/admin/auth/revoke-others', strictLimiter, requireAdmin, (req: AuthedRequest, res: Response) => {
  const revoked = revokeAllAdminSessions(req.adminActor?.token);
  recordSecurityEvent('ADMIN_SESSIONS_REVOKED', req.adminActor?.email || 'owner', getClientIp(req), `Revoked ${revoked} other session(s)`);
  res.json({ ok: true, revoked, message: `Revoked ${revoked} other active admin session(s).` });
});

const recoverSchema = z.object({
  recoveryCode: z.string().optional(),
  firebaseIdToken: z.string().optional(),
  newPassword: z.string().min(10).max(160),
});

app.post('/api/admin/auth/recover', adminLoginLimiter, async (req: Request, res: Response) => {
  const parsed = recoverSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide a valid recovery method and strong new password.' });
    return;
  }
  const ip = getClientIp(req);
  const envRecovery = (process.env.ADMIN_RECOVERY_CODE || '').trim();
  const ownerEmail = getOwnerEmail(DEFAULT_ADMIN_EMAIL);

  let verified = false;
  let method = '';

  if (parsed.data.recoveryCode && envRecovery.length >= 8 && safeEqualString(parsed.data.recoveryCode.trim(), envRecovery)) {
    verified = true;
    method = 'server_recovery_code';
  } else if (parsed.data.firebaseIdToken) {
    try {
      const decoded = await adminAuth.verifyIdToken(parsed.data.firebaseIdToken);
      if (decoded.email_verified && decoded.email?.toLowerCase() === ownerEmail.toLowerCase()) {
        verified = true;
        method = 'verified_owner_firebase';
      }
    } catch {
      verified = false;
    }
  }

  if (!verified) {
    recordSecurityEvent('ADMIN_RECOVERY_DENIED', ownerEmail, ip, 'Invalid recovery credential');
    res.status(403).json({
      error: 'Recovery verification failed. Supply a valid ADMIN_RECOVERY_CODE or sign in with the verified owner Google account.',
    });
    return;
  }

  const resRec = recoverOwnerPassword(parsed.data.newPassword, ownerEmail, method, ip);
  if (!resRec.ok) {
    res.status(400).json({ error: resRec.error });
    return;
  }
  res.json({ ok: true, message: 'Admin password reset. Sign in now with your new password.' });
});

app.get('/api/admin/security/events', requireAdmin, (_req, res) => {
  res.json({ events: getSecurityEvents() });
});

// ---------- Admin Login Policy Management ----------
app.get('/api/admin/login-policy', requireAdmin, (_req, res) => {
  const otpView = getAllIntegrationsView().find((p) => p.id === 'otp');
  res.json({
    policy: getLoginPolicy(),
    otpProviderConfigured: Boolean(otpView?.configured),
    otpProviderStatus: otpView?.status || 'not_connected',
    otpMissingRequirements: otpView?.missingRequirements || [],
  });
});

const loginPolicySchema = z.object({
  emailLoginEnabled: z.boolean().optional(),
  otpLoginEnabled: z.boolean().optional(),
  googleLoginEnabled: z.boolean().optional(),
  otpResendCooldownSeconds: z.number().min(15).max(300).optional(),
});

app.put('/api/admin/login-policy', strictLimiter, requireAdmin, (req: AuthedRequest, res: Response) => {
  const parsed = loginPolicySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid login policy values.' });
    return;
  }
  const otpView = getAllIntegrationsView().find((p) => p.id === 'otp');
  const result = saveLoginPolicy(
    parsed.data,
    req.adminActor?.email || 'owner',
    Boolean(otpView?.configured),
  );
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  recordSecurityEvent(
    'LOGIN_POLICY_UPDATED',
    req.adminActor?.email || 'owner',
    getClientIp(req),
    `Email=${result.policy.emailLoginEnabled ? 'ON' : 'OFF'}, OTP=${result.policy.otpLoginEnabled ? 'ON' : 'OFF'}`,
  );
  res.json({
    ok: true,
    policy: result.policy,
    message: 'Customer login settings updated immediately.',
  });
});

// ---------- Integration Status & Config Center ----------
app.get('/api/integrations/status', requireAdmin, (_req, res) => {
  res.json({ providers: getAllIntegrationsView() });
});

app.get('/api/admin/integrations', requireAdmin, (_req, res) => {
  res.json({ providers: getAllIntegrationsView() });
});

const ALLOWED_PROVIDERS = new Set<ProviderId>(['meta', 'google_ads', 'youtube_ads', 'razorpay', 'email', 'otp', 'whatsapp']);

const saveIntegrationSchema = z.object({
  publicFields: z.record(z.string(), z.union([z.string().max(400), z.number(), z.boolean()])).default({}),
  secrets: z.record(z.string(), z.string().max(2000)).default({}),
});

app.put('/api/admin/integrations/:provider', strictLimiter, requireAdmin, (req: AuthedRequest, res: Response) => {
  const provider = String(req.params.provider || '') as ProviderId;
  if (!ALLOWED_PROVIDERS.has(provider)) {
    res.status(400).json({ error: 'Unknown integration provider.' });
    return;
  }
  const parsed = saveIntegrationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid configuration fields.', details: parsed.error.flatten() });
    return;
  }
  if (provider === 'otp' && typeof parsed.data.publicFields.apiEndpoint === 'string' && parsed.data.publicFields.apiEndpoint.trim()) {
    if (!isSafePublicUrl(parsed.data.publicFields.apiEndpoint.trim())) {
      res.status(400).json({ error: 'OTP API Endpoint must be a valid public HTTPS URL.' });
      return;
    }
  }
  if (provider === 'razorpay' && typeof parsed.data.publicFields.webhookUrl === 'string' && parsed.data.publicFields.webhookUrl.trim()) {
    if (!isSafePublicUrl(parsed.data.publicFields.webhookUrl.trim()) && !parsed.data.publicFields.webhookUrl.startsWith('http://localhost')) {
      res.status(400).json({ error: 'Webhook URL must use HTTPS.' });
      return;
    }
  }

  saveProviderConfig(
    provider,
    parsed.data.publicFields,
    parsed.data.secrets,
    req.adminActor?.email || 'owner',
  );
  recordSecurityEvent('INTEGRATION_CONFIG_SAVED', req.adminActor?.email || 'owner', getClientIp(req), `Provider: ${provider}`);

  res.json({
    ok: true,
    message: 'Configuration saved and encrypted on the server.',
    providers: getAllIntegrationsView(),
  });
});

app.post('/api/admin/integrations/:provider/test', strictLimiter, requireAdmin, async (req: AuthedRequest, res: Response) => {
  const provider = String(req.params.provider || '') as ProviderId;
  if (!ALLOWED_PROVIDERS.has(provider)) {
    res.status(400).json({ error: 'Unknown integration provider.' });
    return;
  }

  let result;
  if (provider === 'meta') result = await testMetaConnection();
  else if (provider === 'google_ads') result = await testGoogleAdsConnection();
  else if (provider === 'youtube_ads') result = await testYouTubeConnection();
  else if (provider === 'razorpay') result = await testRazorpayConnection();
  else if (provider === 'email') result = await testSmtpConnection();
  else if (provider === 'otp') result = await testOtpConnection();
  else {
    result = { ok: false, status: 'not_connected' as const, message: 'No active verifier for this provider.' };
  }

  updateProviderTestResult(provider, result.status, result.message, req.adminActor?.email || 'owner');
  res.status(result.ok ? 200 : 422).json({
    ...result,
    providers: getAllIntegrationsView(),
  });
});

app.post('/api/admin/integrations/:provider/disconnect', strictLimiter, requireAdmin, (req: AuthedRequest, res: Response) => {
  const provider = String(req.params.provider || '') as ProviderId;
  if (!ALLOWED_PROVIDERS.has(provider)) {
    res.status(400).json({ error: 'Unknown integration provider.' });
    return;
  }
  disconnectProvider(provider);
  recordSecurityEvent('INTEGRATION_DISCONNECTED', req.adminActor?.email || 'owner', getClientIp(req), `Provider: ${provider}`);
  res.json({
    ok: true,
    message: `${provider} configuration disconnected and stored secrets cleared.`,
    providers: getAllIntegrationsView(),
  });
});

app.post('/api/admin/integrations/google/oauth-url', requireAdmin, (_req: AuthedRequest, res: Response) => {
  const clientId = resolvePublicField('google_ads', 'clientId', 'GOOGLE_ADS_CLIENT_ID');
  const redirectUrl = resolvePublicField(
    'google_ads',
    'redirectUrl',
    'GOOGLE_ADS_REDIRECT_URL',
    process.env.APP_URL ? `${process.env.APP_URL.replace(/\/$/, '')}/api/oauth/google-ads/callback` : '',
  );
  if (!clientId || !redirectUrl) {
    res.status(400).json({
      error: 'Save your Google OAuth Client ID and OAuth Redirect URL first before generating the authorization link.',
    });
    return;
  }
  const state = crypto.randomBytes(16).toString('hex');
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUrl,
    response_type: 'code',
    scope: 'https://www.googleapis.com/auth/adwords',
    access_type: 'offline',
    prompt: 'consent',
    state,
  });
  res.json({
    oauthUrl: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
    note: 'Complete consent inside your Google Ads advertiser account, then paste the authorized Refresh Token and run Test Connection.',
  });
});

app.post('/api/admin/integrations/email/send-test', strictLimiter, requireAdmin, async (req: AuthedRequest, res: Response) => {
  const recipient = String(req.body?.to || '').trim();
  if (!recipient.includes('@')) {
    res.status(400).json({ error: 'Enter a valid recipient email address.' });
    return;
  }
  const smtpCheck = await testSmtpConnection();
  if (!smtpCheck.ok) {
    res.status(422).json({ ok: false, error: smtpCheck.message });
    return;
  }
  res.json({
    ok: true,
    message: `SMTP handshake verified (${smtpCheck.message}). Full MIME delivery to ${recipient} requires your SMTP AUTH relay enabled on the host server.`,
  });
});

// ---------- Secure Creative Upload ----------
app.post('/api/uploads', requireAuth, (req: AuthedRequest, res: Response) => {
  upload.single('file')(req, res, (err: unknown) => {
    if (err) {
      const message = err instanceof Error ? err.message : 'File upload failed.';
      res.status(400).json({ error: message });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'No creative file provided.' });
      return;
    }
    const isVideo = req.file.mimetype.startsWith('video/');
    res.status(201).json({
      filename: req.file.filename,
      originalName: req.file.originalname.slice(0, 180),
      mimeType: req.file.mimetype,
      sizeBytes: req.file.size,
      creativeType: isVideo ? 'video' : 'image',
      url: `/api/uploads/${encodeURIComponent(req.file.filename)}`,
    });
  });
});

app.get('/api/uploads/:filename', (req: Request, res: Response) => {
  const rawName = String(req.params.filename || '');
  if (!/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|gif|mp4|webm|mov)$/i.test(rawName)) {
    res.status(400).json({ error: 'Invalid file reference.' });
    return;
  }
  const resolved = path.resolve(UPLOADS_DIR, rawName);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'Creative file not found.' });
    return;
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'");
  res.sendFile(resolved);
});

// ---------- Razorpay Payment Order, Signature Verification & Idempotent Webhook ----------
const createOrderSchema = z.object({
  orderId: z.string().min(4).max(128),
  orderNumber: z.string().min(4).max(40).regex(/^[A-Z0-9-]+$/),
  adBudgetInr: z.number().min(100).max(50000000),
  serviceFeeInr: z.number().min(0).max(10000000),
  taxInr: z.number().min(0).max(10000000),
  idempotencyKey: z.string().max(120).optional(),
});

app.post('/api/payments/razorpay/create-order', strictLimiter, requireAuth, async (req: AuthedRequest, res: Response) => {
  const parsed = createOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid order payload.', details: parsed.error.flatten() });
    return;
  }

  const keyId = resolvePublicField('razorpay', 'keyId', 'RAZORPAY_KEY_ID');
  const keySecret = resolveSecret('razorpay', 'keySecret', 'RAZORPAY_KEY_SECRET');
  if (!keyId || !keySecret) {
    res.status(503).json({
      code: 'RAZORPAY_NOT_CONFIGURED',
      error:
        'Razorpay credentials are not configured yet. Enter Razorpay Key ID and Key Secret under Admin Panel → API Integrations (or set server env secrets).',
    });
    return;
  }

  const { orderNumber, adBudgetInr, serviceFeeInr, taxInr, idempotencyKey } = parsed.data;
  const expectedTotalInr = Math.round((adBudgetInr + serviceFeeInr + taxInr) * 100) / 100;
  const amountPaise = Math.round(expectedTotalInr * 100);

  // Prevent duplicate gateway orders for the same order retry
  const idemKey = idempotencyKey || `${req.authUser?.uid || ''}:${orderNumber}:${amountPaise}`;
  const cached = getIdempotentOrder(idemKey);
  if (cached && cached.amountPaise === amountPaise) {
    res.json({
      keyId: cached.keyId,
      razorpayOrderId: cached.razorpayOrderId,
      amountPaise: cached.amountPaise,
      currency: cached.currency,
      totalAmountInr: expectedTotalInr,
      reused: true,
    });
    return;
  }

  try {
    const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authHeader}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt: orderNumber,
        notes: {
          orderNumber,
          uid: req.authUser?.uid || '',
          adBudgetInr: String(adBudgetInr),
          serviceFeeInr: String(serviceFeeInr),
          taxInr: String(taxInr),
        },
      }),
    });

    const data = (await rzpRes.json()) as { id?: string; amount?: number; currency?: string; error?: { description?: string } };
    if (!rzpRes.ok || !data.id) {
      res.status(502).json({
        error: data.error?.description || 'Failed to create payment order with Razorpay.',
      });
      return;
    }

    saveIdempotentOrder(idemKey, {
      razorpayOrderId: data.id,
      amountPaise: data.amount ?? amountPaise,
      currency: data.currency || 'INR',
      keyId,
    });

    res.json({
      keyId,
      razorpayOrderId: data.id,
      amountPaise: data.amount ?? amountPaise,
      currency: data.currency || 'INR',
      totalAmountInr: expectedTotalInr,
      reused: false,
    });
  } catch {
    res.status(502).json({ error: 'Unable to reach Razorpay servers. Please try again.' });
  }
});

const verifyPaymentSchema = z.object({
  razorpay_order_id: z.string().min(4).max(120),
  razorpay_payment_id: z.string().min(4).max(120),
  razorpay_signature: z.string().min(10).max(256),
});

app.post('/api/payments/razorpay/verify', strictLimiter, requireAuth, (req: AuthedRequest, res: Response) => {
  const parsed = verifyPaymentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid verification fields.' });
    return;
  }

  const keySecret = resolveSecret('razorpay', 'keySecret', 'RAZORPAY_KEY_SECRET');
  if (!keySecret) {
    res.status(503).json({
      code: 'RAZORPAY_NOT_CONFIGURED',
      error: 'Razorpay Key Secret is not configured on the server.',
    });
    return;
  }

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = parsed.data;
  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(razorpay_signature, 'utf8');
  const valid = expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);

  if (!valid) {
    res.status(400).json({ verified: false, error: 'Payment signature verification failed.' });
    return;
  }

  const duplicate = hasProcessedPayment(razorpay_payment_id);
  markPaymentProcessed(razorpay_payment_id);
  res.json({
    verified: true,
    duplicate,
    razorpayOrderId: razorpay_order_id,
    razorpayPaymentId: razorpay_payment_id,
    verifiedAt: new Date().toISOString(),
  });
});

app.post('/api/webhooks/razorpay', (req: AuthedRequest, res: Response) => {
  const webhookSecret = resolveSecret('razorpay', 'webhookSecret', 'RAZORPAY_WEBHOOK_SECRET');
  if (!webhookSecret) {
    res.status(503).json({ error: 'Razorpay webhook secret not configured.' });
    return;
  }
  const signature = String(req.headers['x-razorpay-signature'] || '');
  const rawBody = req.rawBody || Buffer.from('');
  const expected = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(signature, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    res.status(400).json({ error: 'Invalid webhook signature.' });
    return;
  }

  const event = typeof req.body?.event === 'string' ? req.body.event : 'unknown';
  const paymentId = req.body?.payload?.payment?.entity?.id;
  const orderRef = req.body?.payload?.order?.entity?.id || req.body?.payload?.payment?.entity?.order_id || '';
  const eventKey = paymentId ? `${event}:${paymentId}` : `${event}:${orderRef}`;

  if (['payment.captured', 'payment.failed', 'order.paid'].includes(event)) {
    if (eventKey && hasProcessedPayment(eventKey)) {
      res.json({ received: true, duplicate: true, event });
      return;
    }
    if (eventKey) markPaymentProcessed(eventKey);
    recordSecurityEvent('RAZORPAY_WEBHOOK', 'razorpay', getClientIp(req), `event=${event}, ref=${paymentId || orderRef}`);
  }
  res.json({ received: true, duplicate: false, event });
});

// ---------- OTP Endpoints (OFF by default — never sends fake OTPs) ----------
const otpSendSchema = z.object({
  phone: z.string().min(8).max(20),
});

app.post('/api/otp/send', strictLimiter, (req: Request, res: Response) => {
  const parsed = otpSendSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid phone number.' });
    return;
  }
  const policy = getLoginPolicy();
  const otpView = getAllIntegrationsView().find((p) => p.id === 'otp');
  if (!policy.otpLoginEnabled || !otpView?.configured) {
    res.status(503).json({
      code: 'OTP_NOT_CONFIGURED',
      error: !otpView?.configured
        ? `OTP provider is not configured on the server. Missing: ${otpView?.missingRequirements?.join(', ') || 'credentials'}. Keep OTP Login OFF until configured.`
        : 'OTP Login is currently turned OFF by the administrator.',
    });
    return;
  }
  const phoneKey = parsed.data.phone.replace(/[^\d+]/g, '');
  const cooldown = checkOtpCooldown(phoneKey);
  if (cooldown > 0) {
    res.status(429).json({
      error: `Please wait ${cooldown} second(s) before requesting another OTP.`,
      retryAfterSeconds: cooldown,
    });
    return;
  }
  markOtpSent(phoneKey, policy.otpResendCooldownSeconds);
  res.status(501).json({
    code: 'OTP_ADAPTER_REQUIRED',
    error: `Configured OTP provider (${String(otpView.publicFields.provider || 'custom')}) requires live SMS template activation before dispatching codes.`,
  });
});

app.post('/api/otp/verify', strictLimiter, (_req: Request, res: Response) => {
  const policy = getLoginPolicy();
  const otpView = getAllIntegrationsView().find((p) => p.id === 'otp');
  if (!policy.otpLoginEnabled || !otpView?.configured) {
    res.status(503).json({
      code: 'OTP_NOT_CONFIGURED',
      error: 'OTP verification is disabled until a real OTP provider is configured and enabled.',
    });
    return;
  }
  res.status(501).json({ error: 'OTP provider adapter not yet finalized.' });
});

// ---------- Admin Ad Platform Draft Action ----------
const campaignSubmitSchema = z.object({
  platform: z.enum(['meta', 'google', 'youtube']),
  orderNumber: z.string().min(4).max(40),
  campaignName: z.string().min(2).max(160),
  objective: z.string().min(2).max(80),
  dailyBudgetInr: z.number().min(100).max(5000000),
  headline: z.string().min(1).max(140),
  description: z.string().max(600).default(''),
});

app.post('/api/admin/campaigns/sync', strictLimiter, requireAdmin, async (req: AuthedRequest, res: Response) => {
  const parsed = campaignSubmitSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid campaign payload.' });
    return;
  }

  if (parsed.data.platform === 'meta') {
    const result = await submitMetaCampaign(parsed.data);
    res.status(result.ok ? 200 : 422).json(result);
    return;
  }

  const provider = parsed.data.platform === 'google' ? getGoogleAdsStatus() : getYouTubeAdsStatus();
  if (!provider.configured) {
    res.status(422).json({
      ok: false,
      status: provider.status,
      platformCampaignId: null,
      message: `${provider.name} is not configured. Missing: ${provider.missingRequirements.join(', ')}. Please create the campaign manually in the authorized ad account and record the platform Campaign ID.`,
    });
    return;
  }

  res.status(422).json({
    ok: false,
    status: 'pending_authorization',
    platformCampaignId: null,
    message: `Direct advertiser authorization is required for ${provider.name}. Record the authorized campaign ID after creating it inside Google Ads.`,
  });
});

// ---------- Mount Vite Dev Middleware or Static Production Build ----------
async function start() {
  if (!isProduction) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Klik Ads server running on http://0.0.0.0:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
