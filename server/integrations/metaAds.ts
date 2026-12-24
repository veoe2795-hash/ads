import { resolvePublicField, resolveSecret } from '../lib/vault.ts';

export type IntegrationStatus =
  | 'not_connected'
  | 'pending_authorization'
  | 'connected'
  | 'api_error'
  | 'campaign_created'
  | 'campaign_active';

export interface IntegrationProviderStatus {
  id: 'meta' | 'google_ads' | 'youtube_ads' | 'razorpay' | 'otp' | 'email' | 'whatsapp';
  name: string;
  category: 'ad_platform' | 'payment' | 'messaging';
  status: IntegrationStatus;
  configured: boolean;
  missingRequirements: string[];
  complianceNote: string;
  lastCheckedAt: string;
}

export function getMetaStatus(): IntegrationProviderStatus {
  const missing: string[] = [];
  if (!resolvePublicField('meta', 'appId', 'META_APP_ID')) missing.push('META_APP_ID');
  if (!resolveSecret('meta', 'appSecret', 'META_APP_SECRET')) missing.push('META_APP_SECRET');
  if (!resolveSecret('meta', 'accessToken', 'META_ACCESS_TOKEN')) missing.push('META_ACCESS_TOKEN');
  if (!resolvePublicField('meta', 'adAccountId', 'META_AD_ACCOUNT_ID')) missing.push('META_AD_ACCOUNT_ID');

  const configured = missing.length === 0;
  return {
    id: 'meta',
    name: 'Meta Marketing API (Facebook & Instagram)',
    category: 'ad_platform',
    status: configured ? 'connected' : missing.length < 4 ? 'pending_authorization' : 'not_connected',
    configured,
    missingRequirements: missing,
    complianceNote:
      'Requires an approved Meta Business Manager app, advertiser-authorized asset permissions, and ads_management review. Manual admin creation is used whenever API access is unavailable.',
    lastCheckedAt: new Date().toISOString(),
  };
}

export interface MetaCampaignDraftPayload {
  orderNumber: string;
  campaignName: string;
  objective: string;
  dailyBudgetInr: number;
  headline: string;
  description: string;
}

export async function submitMetaCampaign(payload: MetaCampaignDraftPayload) {
  const status = getMetaStatus();
  if (!status.configured) {
    return {
      ok: false,
      status: status.status,
      platformCampaignId: null,
      message: `Meta Marketing API is not configured. Missing: ${status.missingRequirements.join(', ')}. Configure it under Admin Panel → API Integrations or create the campaign manually.`,
      receivedDraft: payload.orderNumber,
    };
  }
  const adAccountId = resolvePublicField('meta', 'adAccountId', 'META_AD_ACCOUNT_ID').replace(/^act_/, '').replace(/[^0-9a-zA-Z_]/g, '');
  const apiVersion = resolvePublicField('meta', 'apiVersion', 'META_API_VERSION', 'v21.0').replace(/[^v0-9.]/g, '') || 'v21.0';
  const accessToken = resolveSecret('meta', 'accessToken', 'META_ACCESS_TOKEN');
  const endpoint = `https://graph.facebook.com/${apiVersion}/act_${adAccountId}/campaigns`;
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: payload.campaignName,
        objective: payload.objective.toUpperCase(),
        status: 'PAUSED',
        special_ad_categories: [],
      }),
    });
    const data = (await response.json()) as { id?: string; error?: { message?: string } };
    if (!response.ok || !data.id) {
      return {
        ok: false,
        status: 'api_error' as IntegrationStatus,
        platformCampaignId: null,
        message: data.error?.message || 'Meta Marketing API rejected the campaign creation request.',
      };
    }
    return {
      ok: true,
      status: 'campaign_created' as IntegrationStatus,
      platformCampaignId: data.id,
      message: 'Campaign created in PAUSED state on Meta Ads Manager awaiting review.',
    };
  } catch (err) {
    return {
      ok: false,
      status: 'api_error' as IntegrationStatus,
      platformCampaignId: null,
      message: err instanceof Error ? err.message : 'Network error calling Meta Marketing API.',
    };
  }
}
