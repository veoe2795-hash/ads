import net from 'node:net';
import tls from 'node:tls';
import {
  getProviderRecord,
  isEncryptionKeyPersistent,
  isSafePublicUrl,
  resolvePublicField,
  resolveSecret,
  sanitizeHostForSocket,
  type ProviderId,
} from '../lib/vault.ts';

export interface FullIntegrationView {
  id: ProviderId;
  name: string;
  category: 'ad_platform' | 'payment' | 'messaging';
  status: 'not_connected' | 'pending_authorization' | 'connected' | 'api_error';
  configured: boolean;
  missingRequirements: string[];
  complianceNote: string;
  publicFields: Record<string, string | number | boolean>;
  secretMasks: Record<string, string>;
  lastTestMessage: string;
  lastCheckedAt: string | null;
  updatedAt: string | null;
  updatedBy: string | null;
  encryptionPersistent: boolean;
}

export interface ConnectionTestResult {
  ok: boolean;
  status: 'not_connected' | 'pending_authorization' | 'connected' | 'api_error';
  message: string;
  details?: Record<string, string | number | boolean | null>;
}

function buildMissing(pairs: Array<[string, string]>): string[] {
  return pairs.filter(([, val]) => !val).map(([label]) => label);
}

export function getAllIntegrationsView(): FullIntegrationView[] {
  const encryptionPersistent = isEncryptionKeyPersistent();

  // Meta
  const metaAppId = resolvePublicField('meta', 'appId', 'META_APP_ID');
  const metaAdAccountId = resolvePublicField('meta', 'adAccountId', 'META_AD_ACCOUNT_ID');
  const metaBusinessId = resolvePublicField('meta', 'businessPortfolioId', 'META_BUSINESS_PORTFOLIO_ID');
  const metaApiVersion = resolvePublicField('meta', 'apiVersion', 'META_API_VERSION', 'v21.0');
  const metaAppSecret = resolveSecret('meta', 'appSecret', 'META_APP_SECRET');
  const metaAccessToken = resolveSecret('meta', 'accessToken', 'META_ACCESS_TOKEN');
  const metaRec = getProviderRecord('meta');
  const metaMissing = buildMissing([
    ['Meta App ID', metaAppId],
    ['Meta App Secret', metaAppSecret],
    ['Access Token', metaAccessToken],
    ['Ad Account ID', metaAdAccountId],
  ]);

  // Google Ads
  const gProjectId = resolvePublicField('google_ads', 'projectId', 'GOOGLE_CLOUD_PROJECT_ID');
  const gClientId = resolvePublicField('google_ads', 'clientId', 'GOOGLE_ADS_CLIENT_ID');
  const gRedirectUrl = resolvePublicField('google_ads', 'redirectUrl', 'GOOGLE_ADS_REDIRECT_URL');
  const gCustomerId = resolvePublicField('google_ads', 'customerId', 'GOOGLE_ADS_CUSTOMER_ID');
  const gManagerId = resolvePublicField('google_ads', 'managerCustomerId', 'GOOGLE_ADS_MANAGER_ID');
  const gDevToken = resolveSecret('google_ads', 'developerToken', 'GOOGLE_ADS_DEVELOPER_TOKEN');
  const gClientSecret = resolveSecret('google_ads', 'clientSecret', 'GOOGLE_ADS_CLIENT_SECRET');
  const gRefreshToken = resolveSecret('google_ads', 'refreshToken', 'GOOGLE_ADS_REFRESH_TOKEN');
  const gRec = getProviderRecord('google_ads');
  const gMissing = buildMissing([
    ['Developer Token', gDevToken],
    ['OAuth Client ID', gClientId],
    ['OAuth Client Secret', gClientSecret],
    ['Refresh Token', gRefreshToken],
    ['Google Ads Customer ID', gCustomerId],
  ]);

  // YouTube
  const ytChannelId = resolvePublicField('youtube_ads', 'channelId', 'YOUTUBE_CHANNEL_ID');
  const ytChannelHandle = resolvePublicField('youtube_ads', 'channelHandle', 'YOUTUBE_CHANNEL_HANDLE');
  const ytRec = getProviderRecord('youtube_ads');
  const ytMissing = [...gMissing, ...(ytChannelId ? [] : ['YouTube Channel ID (optional for linking)'])];

  // Razorpay
  const rzpKeyId = resolvePublicField('razorpay', 'keyId', 'RAZORPAY_KEY_ID');
  const rzpMode = resolvePublicField('razorpay', 'mode', 'RAZORPAY_MODE', rzpKeyId.startsWith('rzp_live_') ? 'live' : 'test');
  const rzpWebhookUrl = resolvePublicField(
    'razorpay',
    'webhookUrl',
    'APP_URL',
    process.env.APP_URL ? `${process.env.APP_URL.replace(/\/$/, '')}/api/webhooks/razorpay` : '',
  );
  const rzpKeySecret = resolveSecret('razorpay', 'keySecret', 'RAZORPAY_KEY_SECRET');
  const rzpWebhookSecret = resolveSecret('razorpay', 'webhookSecret', 'RAZORPAY_WEBHOOK_SECRET');
  const rzpRec = getProviderRecord('razorpay');
  const rzpMissing = buildMissing([
    ['Razorpay Key ID', rzpKeyId],
    ['Razorpay Key Secret', rzpKeySecret],
  ]);

  // Email SMTP
  const smtpHost = resolvePublicField('email', 'smtpHost', 'SMTP_HOST');
  const smtpPort = Number(resolvePublicField('email', 'smtpPort', 'SMTP_PORT', '587')) || 587;
  const smtpUser = resolvePublicField('email', 'smtpUser', 'SMTP_USER');
  const senderEmail = resolvePublicField('email', 'senderEmail', 'EMAIL_FROM');
  const senderName = resolvePublicField('email', 'senderName', 'EMAIL_FROM_NAME', 'Klik Ads');
  const smtpPass = resolveSecret('email', 'smtpPass', 'SMTP_PASS');
  const emailRec = getProviderRecord('email');
  const emailMissing = buildMissing([
    ['SMTP Host', smtpHost],
    ['SMTP Username', smtpUser],
    ['SMTP Password', smtpPass],
    ['Sender Email', senderEmail],
  ]);

  // OTP
  const otpProvider = resolvePublicField('otp', 'provider', 'OTP_PROVIDER');
  const otpSenderId = resolvePublicField('otp', 'senderId', 'OTP_SENDER_ID');
  const otpEndpoint = resolvePublicField('otp', 'apiEndpoint', 'OTP_API_ENDPOINT');
  const otpExpiry = Number(resolvePublicField('otp', 'expiryMinutes', 'OTP_EXPIRY_MINUTES', '5')) || 5;
  const otpMaxAttempts = Number(resolvePublicField('otp', 'maxAttempts', 'OTP_MAX_ATTEMPTS', '3')) || 3;
  const otpEnabled = Boolean(getProviderRecord('otp')?.publicFields?.enabled ?? false);
  const otpApiKey = resolveSecret('otp', 'apiKey', 'OTP_API_KEY');
  const otpRec = getProviderRecord('otp');
  const otpMissing = buildMissing([
    ['OTP Provider', otpProvider],
    ['API Key', otpApiKey],
    ['Sender ID', otpSenderId],
    ['API Endpoint (HTTPS)', otpEndpoint],
  ]);

  const computeStatus = (
    missingCount: number,
    totalCount: number,
    rec: ReturnType<typeof getProviderRecord>,
  ): FullIntegrationView['status'] => {
    if (rec?.lastTestStatus === 'connected' && missingCount === 0) return 'connected';
    if (rec?.lastTestStatus === 'api_error') return 'api_error';
    if (missingCount === 0) return 'pending_authorization';
    if (missingCount < totalCount) return 'pending_authorization';
    return 'not_connected';
  };

  return [
    {
      id: 'meta',
      name: 'Meta Marketing API (Facebook & Instagram)',
      category: 'ad_platform',
      status: computeStatus(metaMissing.length, 4, metaRec),
      configured: metaMissing.length === 0,
      missingRequirements: metaMissing,
      complianceNote:
        'Requires an approved Meta Business Manager app, authorized advertiser assets, and ads_management permission review. Manual campaign fallback remains available until verified.',
      publicFields: {
        appId: metaAppId,
        adAccountId: metaAdAccountId,
        businessPortfolioId: metaBusinessId,
        apiVersion: metaApiVersion,
        permissionsStatus: String(metaRec?.publicFields?.permissionsStatus || 'Unverified'),
      },
      secretMasks: metaRec?.secretMasks || (metaAppSecret || metaAccessToken ? {
        ...(metaAppSecret ? { appSecret: 'env••••configured' } : {}),
        ...(metaAccessToken ? { accessToken: 'env••••configured' } : {}),
      } : {}),
      lastTestMessage: metaRec?.lastTestMessage || (metaMissing.length ? 'Enter credentials and click Test Connection.' : 'Saved. Run Test Connection to verify.'),
      lastCheckedAt: metaRec?.lastCheckedAt || null,
      updatedAt: metaRec?.updatedAt || null,
      updatedBy: metaRec?.updatedBy || null,
      encryptionPersistent,
    },
    {
      id: 'google_ads',
      name: 'Google Ads API',
      category: 'ad_platform',
      status: computeStatus(gMissing.length, 5, gRec),
      configured: gMissing.length === 0,
      missingRequirements: gMissing,
      complianceNote:
        'Must use direct advertiser OAuth authorization, an approved Google Cloud project, and an approved developer token. Unauthorized shared proxies are strictly disallowed.',
      publicFields: {
        projectId: gProjectId,
        clientId: gClientId,
        redirectUrl: gRedirectUrl,
        customerId: gCustomerId,
        managerCustomerId: gManagerId,
      },
      secretMasks: gRec?.secretMasks || (gDevToken || gClientSecret || gRefreshToken ? {
        ...(gDevToken ? { developerToken: 'env••••configured' } : {}),
        ...(gClientSecret ? { clientSecret: 'env••••configured' } : {}),
        ...(gRefreshToken ? { refreshToken: 'env••••configured' } : {}),
      } : {}),
      lastTestMessage: gRec?.lastTestMessage || (gMissing.length ? 'Complete OAuth & API fields and click Test Connection.' : 'Saved. Run Test Connection to verify OAuth refresh.'),
      lastCheckedAt: gRec?.lastCheckedAt || null,
      updatedAt: gRec?.updatedAt || null,
      updatedBy: gRec?.updatedBy || null,
      encryptionPersistent,
    },
    {
      id: 'youtube_ads',
      name: 'YouTube Ads (via Google Ads API)',
      category: 'ad_platform',
      status: gRec?.lastTestStatus === 'connected' && gMissing.length === 0 ? 'connected' : gMissing.length < 5 ? 'pending_authorization' : 'not_connected',
      configured: gMissing.length === 0,
      missingRequirements: ytMissing,
      complianceNote:
        'YouTube advertising runs strictly through your linked Google Ads account. Connecting a YouTube channel alone never launches or activates ads.',
      publicFields: {
        channelId: ytChannelId,
        channelHandle: ytChannelHandle,
        googleAdsLinked: gMissing.length === 0,
      },
      secretMasks: ytRec?.secretMasks || {},
      lastTestMessage: ytRec?.lastTestMessage || 'YouTube Ads shares authorization with Google Ads API.',
      lastCheckedAt: ytRec?.lastCheckedAt || gRec?.lastCheckedAt || null,
      updatedAt: ytRec?.updatedAt || null,
      updatedBy: ytRec?.updatedBy || null,
      encryptionPersistent,
    },
    {
      id: 'razorpay',
      name: 'Razorpay Payment Gateway',
      category: 'payment',
      status: computeStatus(rzpMissing.length, 2, rzpRec),
      configured: rzpMissing.length === 0,
      missingRequirements: rzpMissing,
      complianceNote:
        'Orders and HMAC SHA-256 signature verification run strictly on the backend. Test Mode is recommended before enabling Live Mode.',
      publicFields: {
        keyId: rzpKeyId,
        mode: rzpMode,
        webhookUrl: rzpWebhookUrl,
        webhookConfigured: Boolean(rzpWebhookSecret),
      },
      secretMasks: rzpRec?.secretMasks || (rzpKeySecret || rzpWebhookSecret ? {
        ...(rzpKeySecret ? { keySecret: 'env••••configured' } : {}),
        ...(rzpWebhookSecret ? { webhookSecret: 'env••••configured' } : {}),
      } : {}),
      lastTestMessage: rzpRec?.lastTestMessage || (rzpMissing.length ? 'Add Key ID and Key Secret to enable checkout.' : 'Saved. Run Test Connection to verify credentials.'),
      lastCheckedAt: rzpRec?.lastCheckedAt || null,
      updatedAt: rzpRec?.updatedAt || null,
      updatedBy: rzpRec?.updatedBy || null,
      encryptionPersistent,
    },
    {
      id: 'email',
      name: 'Email Notification Service (SMTP)',
      category: 'messaging',
      status: computeStatus(emailMissing.length, 4, emailRec),
      configured: emailMissing.length === 0,
      missingRequirements: emailMissing,
      complianceNote:
        'Sends order receipts, payment confirmations, and campaign status alerts using authenticated TLS SMTP.',
      publicFields: {
        smtpHost,
        smtpPort,
        smtpUser,
        senderEmail,
        senderName,
      },
      secretMasks: emailRec?.secretMasks || (smtpPass ? { smtpPass: 'env••••configured' } : {}),
      lastTestMessage: emailRec?.lastTestMessage || (emailMissing.length ? 'Configure SMTP host, username, password, and sender.' : 'Saved. Run Test Connection to verify SMTP reachability.'),
      lastCheckedAt: emailRec?.lastCheckedAt || null,
      updatedAt: emailRec?.updatedAt || null,
      updatedBy: emailRec?.updatedBy || null,
      encryptionPersistent,
    },
    {
      id: 'otp',
      name: 'OTP Verification Service',
      category: 'messaging',
      status: computeStatus(otpMissing.length, 4, otpRec),
      configured: otpMissing.length === 0,
      missingRequirements: otpMissing,
      complianceNote:
        'OTP Login remains OFF by default. Never enable until a real provider endpoint passes verification.',
      publicFields: {
        provider: otpProvider,
        senderId: otpSenderId,
        apiEndpoint: otpEndpoint,
        expiryMinutes: otpExpiry,
        maxAttempts: otpMaxAttempts,
        enabled: otpEnabled,
      },
      secretMasks: otpRec?.secretMasks || (otpApiKey ? { apiKey: 'env••••configured' } : {}),
      lastTestMessage: otpRec?.lastTestMessage || 'OTP is OFF by default until provider configuration is verified.',
      lastCheckedAt: otpRec?.lastCheckedAt || null,
      updatedAt: otpRec?.updatedAt || null,
      updatedBy: otpRec?.updatedBy || null,
      encryptionPersistent,
    },
  ];
}

// ---------- Real Connection Verifiers ----------
export async function testMetaConnection(): Promise<ConnectionTestResult> {
  const accessToken = resolveSecret('meta', 'accessToken', 'META_ACCESS_TOKEN');
  const adAccountId = resolvePublicField('meta', 'adAccountId', 'META_AD_ACCOUNT_ID').replace(/^act_/, '').replace(/[^0-9]/g, '');
  const apiVersion = resolvePublicField('meta', 'apiVersion', 'META_API_VERSION', 'v21.0').replace(/[^v0-9.]/g, '') || 'v21.0';

  if (!accessToken) {
    return { ok: false, status: 'not_connected', message: 'Meta Access Token is missing.' };
  }

  try {
    const meRes = await fetch(`https://graph.facebook.com/${apiVersion}/me?fields=id,name`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(10000),
    });
    const meData = (await meRes.json()) as { id?: string; name?: string; error?: { message?: string } };
    if (!meRes.ok || !meData.id) {
      return {
        ok: false,
        status: 'api_error',
        message: meData.error?.message || `Meta Graph API returned HTTP ${meRes.status}.`,
      };
    }

    let accountSummary = 'Token verified';
    if (adAccountId) {
      const accRes = await fetch(
        `https://graph.facebook.com/${apiVersion}/act_${adAccountId}?fields=id,name,currency,account_status`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: AbortSignal.timeout(10000),
        },
      );
      const accData = (await accRes.json()) as { name?: string; currency?: string; error?: { message?: string } };
      if (!accRes.ok) {
        return {
          ok: false,
          status: 'api_error',
          message: `Token valid for ${meData.name || meData.id}, but Ad Account check failed: ${accData.error?.message || `HTTP ${accRes.status}`}`,
        };
      }
      accountSummary = `Ad Account: ${accData.name || adAccountId} (${accData.currency || 'INR'})`;
    }

    return {
      ok: true,
      status: 'connected',
      message: `Connected as ${meData.name || meData.id}. ${accountSummary}.`,
      details: { userId: meData.id, permissionsStatus: 'Token Active — verify ads_management in Meta App Review' },
    };
  } catch (err) {
    return {
      ok: false,
      status: 'api_error',
      message: err instanceof Error ? err.message : 'Unable to reach Meta Graph API.',
    };
  }
}

export async function testGoogleAdsConnection(): Promise<ConnectionTestResult> {
  const clientId = resolvePublicField('google_ads', 'clientId', 'GOOGLE_ADS_CLIENT_ID');
  const clientSecret = resolveSecret('google_ads', 'clientSecret', 'GOOGLE_ADS_CLIENT_SECRET');
  const refreshToken = resolveSecret('google_ads', 'refreshToken', 'GOOGLE_ADS_REFRESH_TOKEN');
  const devToken = resolveSecret('google_ads', 'developerToken', 'GOOGLE_ADS_DEVELOPER_TOKEN');
  const customerId = resolvePublicField('google_ads', 'customerId', 'GOOGLE_ADS_CUSTOMER_ID');

  const missing = buildMissing([
    ['OAuth Client ID', clientId],
    ['OAuth Client Secret', clientSecret],
    ['Refresh Token', refreshToken],
  ]);
  if (missing.length > 0) {
    return {
      ok: false,
      status: 'pending_authorization',
      message: `Cannot test Google OAuth refresh yet. Missing: ${missing.join(', ')}.`,
    };
  }

  try {
    const body = new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    });
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      signal: AbortSignal.timeout(10000),
    });
    const data = (await res.json()) as { access_token?: string; error_description?: string; error?: string };
    if (!res.ok || !data.access_token) {
      return {
        ok: false,
        status: 'api_error',
        message: data.error_description || data.error || `Google OAuth returned HTTP ${res.status}.`,
      };
    }

    if (!devToken || !customerId) {
      return {
        ok: false,
        status: 'pending_authorization',
        message: 'Google OAuth refresh token verified, but Developer Token and Customer ID are still required to complete Google Ads API access.',
      };
    }

    return {
      ok: true,
      status: 'connected',
      message: `Google OAuth refresh succeeded and API configuration is present for Customer ID ${customerId}. Verify developer token approval level in Google Ads API Center before live launches.`,
    };
  } catch (err) {
    return {
      ok: false,
      status: 'api_error',
      message: err instanceof Error ? err.message : 'Unable to reach Google OAuth servers.',
    };
  }
}

export async function testRazorpayConnection(): Promise<ConnectionTestResult> {
  const keyId = resolvePublicField('razorpay', 'keyId', 'RAZORPAY_KEY_ID');
  const keySecret = resolveSecret('razorpay', 'keySecret', 'RAZORPAY_KEY_SECRET');
  if (!keyId || !keySecret) {
    return { ok: false, status: 'not_connected', message: 'Razorpay Key ID and Key Secret are required.' };
  }

  try {
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const res = await fetch('https://api.razorpay.com/v1/orders?count=1', {
      headers: { Authorization: `Basic ${auth}` },
      signal: AbortSignal.timeout(10000),
    });
    const data = (await res.json()) as { error?: { description?: string } };
    if (!res.ok) {
      return {
        ok: false,
        status: 'api_error',
        message: data.error?.description || `Razorpay rejected credentials (HTTP ${res.status}).`,
      };
    }
    const mode = keyId.startsWith('rzp_live_') ? 'Live Mode' : 'Test Mode';
    return {
      ok: true,
      status: 'connected',
      message: `Razorpay authentication verified successfully (${mode}).`,
    };
  } catch (err) {
    return {
      ok: false,
      status: 'api_error',
      message: err instanceof Error ? err.message : 'Unable to reach Razorpay API.',
    };
  }
}

export async function testSmtpConnection(): Promise<ConnectionTestResult> {
  const rawHost = resolvePublicField('email', 'smtpHost', 'SMTP_HOST');
  const port = Number(resolvePublicField('email', 'smtpPort', 'SMTP_PORT', '587')) || 587;
  const user = resolvePublicField('email', 'smtpUser', 'SMTP_USER');
  const pass = resolveSecret('email', 'smtpPass', 'SMTP_PASS');

  const host = sanitizeHostForSocket(rawHost);
  if (!host || !user || !pass) {
    return { ok: false, status: 'not_connected', message: 'Enter a valid public SMTP host, username, and password first.' };
  }

  return new Promise((resolve) => {
    const useTls = port === 465;
    const socket = useTls
      ? tls.connect({ host, port, servername: host, timeout: 8000 })
      : net.createConnection({ host, port, timeout: 8000 });

    let banner = '';
    const done = (result: ConnectionTestResult) => {
      socket.destroy();
      resolve(result);
    };

    socket.on('timeout', () => done({ ok: false, status: 'api_error', message: `SMTP connection to ${host}:${port} timed out.` }));
    socket.on('error', (err) => done({ ok: false, status: 'api_error', message: `SMTP connection failed: ${err.message}` }));
    socket.on('data', (chunk) => {
      banner += chunk.toString('utf8');
      if (banner.includes('220')) {
        done({
          ok: true,
          status: 'connected',
          message: `Verified SMTP server greeting from ${host}:${port} (${useTls ? 'TLS' : 'STARTTLS ready'}).`,
        });
      }
    });
  });
}

export async function testOtpConnection(): Promise<ConnectionTestResult> {
  const provider = resolvePublicField('otp', 'provider', 'OTP_PROVIDER');
  const endpoint = resolvePublicField('otp', 'apiEndpoint', 'OTP_API_ENDPOINT');
  const senderId = resolvePublicField('otp', 'senderId', 'OTP_SENDER_ID');
  const apiKey = resolveSecret('otp', 'apiKey', 'OTP_API_KEY');

  const missing = buildMissing([
    ['OTP Provider', provider],
    ['API Endpoint', endpoint],
    ['Sender ID', senderId],
    ['API Key', apiKey],
  ]);
  if (missing.length > 0) {
    return { ok: false, status: 'not_connected', message: `Missing OTP settings: ${missing.join(', ')}.` };
  }
  if (!isSafePublicUrl(endpoint)) {
    return { ok: false, status: 'api_error', message: 'OTP API Endpoint must be a valid public HTTPS URL.' };
  }
  return {
    ok: true,
    status: 'pending_authorization',
    message: `OTP endpoint format validated for ${provider}. Send a real test SMS via your provider console before enabling OTP Login for customers.`,
  };
}

export async function testYouTubeConnection(): Promise<ConnectionTestResult> {
  const channelId = resolvePublicField('youtube_ads', 'channelId', 'YOUTUBE_CHANNEL_ID');
  const gRes = await testGoogleAdsConnection();
  if (!gRes.ok) {
    return {
      ok: false,
      status: gRes.status,
      message: `YouTube Ads requires an authorized Google Ads API connection first. ${gRes.message}`,
    };
  }
  return {
    ok: true,
    status: 'connected',
    message: channelId
      ? `Linked Google Ads connection verified with YouTube Channel ID ${channelId}. Remember: no YouTube ad runs until a campaign is confirmed inside Google Ads.`
      : 'Google Ads connection verified for YouTube Ads. Optionally save a YouTube Channel ID for linking.',
  };
}
