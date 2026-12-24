import type { IntegrationProviderStatus } from './metaAds.ts';

function missingGoogleAdsVars(): string[] {
  const missing: string[] = [];
  if (!process.env.GOOGLE_ADS_DEVELOPER_TOKEN) missing.push('GOOGLE_ADS_DEVELOPER_TOKEN');
  if (!process.env.GOOGLE_ADS_CLIENT_ID) missing.push('GOOGLE_ADS_CLIENT_ID');
  if (!process.env.GOOGLE_ADS_CLIENT_SECRET) missing.push('GOOGLE_ADS_CLIENT_SECRET');
  if (!process.env.GOOGLE_ADS_REFRESH_TOKEN) missing.push('GOOGLE_ADS_REFRESH_TOKEN');
  if (!process.env.GOOGLE_ADS_CUSTOMER_ID) missing.push('GOOGLE_ADS_CUSTOMER_ID');
  return missing;
}

export function getGoogleAdsStatus(): IntegrationProviderStatus {
  const missing = missingGoogleAdsVars();
  const configured = missing.length === 0;
  return {
    id: 'google_ads',
    name: 'Google Ads API',
    category: 'ad_platform',
    status: configured ? 'connected' : missing.length < 5 ? 'pending_authorization' : 'not_connected',
    configured,
    missingRequirements: missing,
    complianceNote:
      'Must use direct advertiser OAuth authorization, an approved Google Cloud project, and an approved Google Ads developer token. No shared unauthorized proxy is permitted.',
    lastCheckedAt: new Date().toISOString(),
  };
}

export function getYouTubeAdsStatus(): IntegrationProviderStatus {
  const missing = missingGoogleAdsVars();
  const configured = missing.length === 0;
  return {
    id: 'youtube_ads',
    name: 'YouTube Ads (via Google Ads API)',
    category: 'ad_platform',
    status: configured ? 'connected' : missing.length < 5 ? 'pending_authorization' : 'not_connected',
    configured,
    missingRequirements: missing,
    complianceNote:
      'YouTube advertising runs exclusively through authorized Google Ads accounts and linked YouTube channels. Campaigns stay in draft/pending review until Google confirms creation.',
    lastCheckedAt: new Date().toISOString(),
  };
}

export function getRazorpayStatus(): IntegrationProviderStatus {
  const missing: string[] = [];
  if (!process.env.RAZORPAY_KEY_ID) missing.push('RAZORPAY_KEY_ID');
  if (!process.env.RAZORPAY_KEY_SECRET) missing.push('RAZORPAY_KEY_SECRET');
  const configured = missing.length === 0;
  return {
    id: 'razorpay',
    name: 'Razorpay Payment Gateway',
    category: 'payment',
    status: configured ? 'connected' : 'not_connected',
    configured,
    missingRequirements: missing,
    complianceNote:
      'Orders and HMAC SHA-256 signature verification run strictly on the server. Secret keys are never sent to the browser. Add RAZORPAY_WEBHOOK_SECRET for payment.captured webhooks.',
    lastCheckedAt: new Date().toISOString(),
  };
}

export function getOtpProviderStatus(): IntegrationProviderStatus {
  const missing: string[] = [];
  if (!process.env.OTP_PROVIDER) missing.push('OTP_PROVIDER');
  if (!process.env.OTP_API_KEY) missing.push('OTP_API_KEY');
  if (!process.env.OTP_SENDER_ID) missing.push('OTP_SENDER_ID');
  const configured = missing.length === 0;
  return {
    id: 'otp',
    name: 'OTP Verification Provider',
    category: 'messaging',
    status: configured ? 'connected' : 'not_connected',
    configured,
    missingRequirements: missing,
    complianceNote:
      'OTP Login stays OFF by default. Configure a real SMS/OTP provider before enabling OTP in Admin Settings. No simulated OTP codes are ever sent.',
    lastCheckedAt: new Date().toISOString(),
  };
}

export function getEmailProviderStatus(): IntegrationProviderStatus {
  const missing: string[] = [];
  if (!process.env.SMTP_HOST) missing.push('SMTP_HOST');
  if (!process.env.SMTP_USER) missing.push('SMTP_USER');
  if (!process.env.SMTP_PASS) missing.push('SMTP_PASS');
  if (!process.env.EMAIL_FROM) missing.push('EMAIL_FROM');
  const configured = missing.length === 0;
  return {
    id: 'email',
    name: 'Email Notification Service',
    category: 'messaging',
    status: configured ? 'connected' : 'not_connected',
    configured,
    missingRequirements: missing,
    complianceNote:
      'Used for order confirmations, payment receipts, campaign status alerts, and admin notifications.',
    lastCheckedAt: new Date().toISOString(),
  };
}

export function getWhatsAppProviderStatus(): IntegrationProviderStatus {
  const missing: string[] = [];
  if (!process.env.WHATSAPP_API_URL) missing.push('WHATSAPP_API_URL');
  if (!process.env.WHATSAPP_API_TOKEN) missing.push('WHATSAPP_API_TOKEN');
  if (!process.env.WHATSAPP_PHONE_NUMBER_ID) missing.push('WHATSAPP_PHONE_NUMBER_ID');
  const configured = missing.length === 0;
  return {
    id: 'whatsapp',
    name: 'WhatsApp Business API',
    category: 'messaging',
    status: configured ? 'connected' : 'not_connected',
    configured,
    missingRequirements: missing,
    complianceNote:
      'Automated WhatsApp notifications require an authorized WhatsApp Business API provider and approved templates.',
    lastCheckedAt: new Date().toISOString(),
  };
}
