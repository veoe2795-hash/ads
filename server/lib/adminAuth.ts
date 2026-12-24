import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const AUTH_FILE = path.resolve(DATA_DIR, 'admin.auth.json');

const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes

export interface AdminSecurityEvent {
  id: string;
  action: string;
  actor: string;
  ip: string;
  details: string;
  timestamp: string;
}

interface StoredAdminState {
  version: number;
  ownerEmail: string;
  passwordHash: string; // scrypt$N$r$p$salt$hash
  updatedAt: string;
  events: AdminSecurityEvent[];
}

interface ActiveSession {
  token: string;
  email: string;
  createdAt: number;
  expiresAt: number;
  ip: string;
}

interface FailTracker {
  count: number;
  lockedUntil: number;
}

const activeSessions = new Map<string, ActiveSession>();
const failedLogins = new Map<string, FailTracker>();
let cachedState: StoredAdminState | null = null;

function readState(): StoredAdminState {
  if (cachedState) return cachedState;
  try {
    if (fs.existsSync(AUTH_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(AUTH_FILE, 'utf8')) as Partial<StoredAdminState>;
      cachedState = {
        version: 1,
        ownerEmail: typeof parsed.ownerEmail === 'string' ? parsed.ownerEmail : '',
        passwordHash: typeof parsed.passwordHash === 'string' ? parsed.passwordHash : '',
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
        events: Array.isArray(parsed.events) ? parsed.events.slice(-150) : [],
      };
      return cachedState;
    }
  } catch {
    // Fallback to clean uninitialized state
  }
  cachedState = {
    version: 1,
    ownerEmail: '',
    passwordHash: '',
    updatedAt: '',
    events: [],
  };
  return cachedState;
}

function writeState(next: StoredAdminState): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${AUTH_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(next, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, AUTH_FILE);
  cachedState = next;
}

export function recordSecurityEvent(action: string, actor: string, ip: string, details = ''): void {
  const st = readState();
  const ev: AdminSecurityEvent = {
    id: crypto.randomBytes(6).toString('hex'),
    action: action.slice(0, 80),
    actor: actor.slice(0, 160),
    ip: ip.slice(0, 64),
    details: details.slice(0, 300),
    timestamp: new Date().toISOString(),
  };
  writeState({
    ...st,
    events: [...st.events.slice(-149), ev],
  });
}

export function getSecurityEvents(): AdminSecurityEvent[] {
  return [...readState().events].reverse();
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const N = 16384;
  const r = 8;
  const p = 1;
  const keyLen = 64;
  const derived = crypto.scryptSync(password, salt, keyLen, { N, r, p }).toString('hex');
  return `scrypt$${N}$${r}$${p}$${salt}$${derived}`;
}

export function verifyPasswordHash(password: string, stored: string): boolean {
  const parts = stored.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
  const N = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  const salt = parts[4];
  const expectedHex = parts[5];
  if (!N || !r || !p || !salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, expectedHex.length / 2, { N, r, p });
    const expected = Buffer.from(expectedHex, 'hex');
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function safeEqualString(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function isStrongPassword(password: string): string | null {
  if (password.length < 10) return 'Password must be at least 10 characters long.';
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password)) {
    return 'Password must include both uppercase and lowercase letters.';
  }
  if (!/[0-9]/.test(password)) return 'Password must include at least one number.';
  return null;
}

export function getEnvOwnerEmail(): string {
  return (process.env.ADMIN_OWNER_EMAIL || '').trim().toLowerCase();
}

export function getEnvOwnerPassword(): string {
  return (process.env.ADMIN_OWNER_PASSWORD || '').trim();
}

export function isEnvPasswordManaged(): boolean {
  return getEnvOwnerPassword().length >= 8;
}

export function getOwnerEmail(defaultFallback: string): string {
  const envEmail = getEnvOwnerEmail();
  if (envEmail) return envEmail;
  const stored = readState().ownerEmail.trim().toLowerCase();
  if (stored) return stored;
  return defaultFallback.toLowerCase();
}

export function isAdminSetupNeeded(): boolean {
  if (isEnvPasswordManaged()) return false;
  return !readState().passwordHash;
}

export function getAdminAuthStatus(defaultFallbackEmail: string) {
  const email = getOwnerEmail(defaultFallbackEmail);
  const masked = email.includes('@')
    ? `${email.slice(0, 2)}***@${email.split('@')[1]}`
    : '';
  return {
    needsSetup: isAdminSetupNeeded(),
    envManaged: isEnvPasswordManaged(),
    ownerEmailHint: masked,
    activeSessionCount: pruneExpiredSessions(),
    updatedAt: readState().updatedAt || null,
  };
}

function pruneExpiredSessions(): number {
  const now = Date.now();
  for (const [token, s] of activeSessions.entries()) {
    if (s.expiresAt <= now) activeSessions.delete(token);
  }
  return activeSessions.size;
}

export function getLockoutRemainingMs(key: string): number {
  const entry = failedLogins.get(key);
  if (!entry) return 0;
  const rem = entry.lockedUntil - Date.now();
  if (rem <= 0) {
    failedLogins.delete(key);
    return 0;
  }
  return rem;
}

export function registerFailedLogin(key: string): { locked: boolean; attemptsLeft: number } {
  const entry = failedLogins.get(key) || { count: 0, lockedUntil: 0 };
  entry.count += 1;
  if (entry.count >= MAX_FAILED_ATTEMPTS) {
    entry.lockedUntil = Date.now() + LOCKOUT_MS;
    failedLogins.set(key, entry);
    return { locked: true, attemptsLeft: 0 };
  }
  failedLogins.set(key, entry);
  return { locked: false, attemptsLeft: Math.max(0, MAX_FAILED_ATTEMPTS - entry.count) };
}

export function clearFailedLogins(key: string): void {
  failedLogins.delete(key);
}

export function setupInitialOwnerAdmin(email: string, password: string, ip: string): { ok: true; token: string; expiresAt: number; email: string } | { ok: false; error: string } {
  if (!isAdminSetupNeeded()) {
    return { ok: false, error: 'Owner Admin account is already initialized. Use Admin Login.' };
  }
  const weak = isStrongPassword(password);
  if (weak) return { ok: false, error: weak };
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail.includes('@')) return { ok: false, error: 'Enter a valid owner email address.' };

  const st = readState();
  writeState({
    ...st,
    ownerEmail: normalizedEmail,
    passwordHash: hashPassword(password),
    updatedAt: new Date().toISOString(),
  });
  recordSecurityEvent('OWNER_ADMIN_CLAIMED', normalizedEmail, ip, 'Initial owner password configured via one-time setup');
  const sess = issueAdminSession(normalizedEmail, ip);
  return { ok: true, ...sess };
}

export function verifyOwnerCredentials(
  email: string,
  password: string,
  defaultFallbackEmail: string,
): boolean {
  const normalizedEmail = email.trim().toLowerCase();
  const expectedEmail = getOwnerEmail(defaultFallbackEmail);
  if (!safeEqualString(normalizedEmail, expectedEmail)) return false;

  // Environment password always overrides any claimed fallback hash
  const envPass = getEnvOwnerPassword();
  if (envPass.length >= 8) {
    return safeEqualString(password, envPass);
  }
  const hash = readState().passwordHash;
  if (!hash) return false;
  return verifyPasswordHash(password, hash);
}

export function issueAdminSession(email: string, ip: string): { token: string; expiresAt: number; email: string } {
  pruneExpiredSessions();
  const token = `ksa_${crypto.randomBytes(32).toString('base64url')}`;
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;
  activeSessions.set(token, { token, email, createdAt: now, expiresAt, ip });
  return { token, expiresAt, email };
}

export function verifyAdminSession(token: string): ActiveSession | null {
  if (!token || !token.startsWith('ksa_')) return null;
  const session = activeSessions.get(token);
  if (!session) return null;
  if (session.expiresAt <= Date.now()) {
    activeSessions.delete(token);
    return null;
  }
  return session;
}

export function revokeAdminSession(token: string): void {
  activeSessions.delete(token);
}

export function revokeAllAdminSessions(keepToken?: string): number {
  let count = 0;
  for (const key of activeSessions.keys()) {
    if (key !== keepToken) {
      activeSessions.delete(key);
      count += 1;
    }
  }
  return count;
}

export function changeOwnerPassword(
  currentPassword: string,
  newPassword: string,
  actorEmail: string,
  ip: string,
  keepToken?: string,
): { ok: true } | { ok: false; error: string } {
  if (isEnvPasswordManaged()) {
    return {
      ok: false,
      error: 'Admin password is managed by the ADMIN_OWNER_PASSWORD environment variable. Update it in your hosting Secrets panel.',
    };
  }
  const st = readState();
  if (!st.passwordHash || !verifyPasswordHash(currentPassword, st.passwordHash)) {
    recordSecurityEvent('ADMIN_PASSWORD_CHANGE_FAILED', actorEmail, ip, 'Incorrect current password');
    return { ok: false, error: 'Current password is incorrect.' };
  }
  const weak = isStrongPassword(newPassword);
  if (weak) return { ok: false, error: weak };
  if (verifyPasswordHash(newPassword, st.passwordHash)) {
    return { ok: false, error: 'New password must be different from your current password.' };
  }
  writeState({
    ...st,
    passwordHash: hashPassword(newPassword),
    updatedAt: new Date().toISOString(),
  });
  revokeAllAdminSessions(keepToken);
  recordSecurityEvent('ADMIN_PASSWORD_CHANGED', actorEmail, ip, 'Other active sessions revoked');
  return { ok: true };
}

export function recoverOwnerPassword(
  newPassword: string,
  actorEmail: string,
  method: string,
  ip: string,
): { ok: true } | { ok: false; error: string } {
  if (isEnvPasswordManaged()) {
    return {
      ok: false,
      error: 'Admin password is controlled by ADMIN_OWNER_PASSWORD env variable. Update it in your server settings.',
    };
  }
  const weak = isStrongPassword(newPassword);
  if (weak) return { ok: false, error: weak };
  const st = readState();
  writeState({
    ...st,
    ownerEmail: st.ownerEmail || actorEmail.toLowerCase(),
    passwordHash: hashPassword(newPassword),
    updatedAt: new Date().toISOString(),
  });
  revokeAllAdminSessions();
  recordSecurityEvent('ADMIN_PASSWORD_RECOVERED', actorEmail, ip, `Recovery method: ${method}`);
  return { ok: true };
}
