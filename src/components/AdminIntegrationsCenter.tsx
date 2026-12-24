import { useEffect, useState } from 'react';
import {
  Save,
  RefreshCw,
  Unplug,
  ShieldCheck,
  AlertTriangle,
  ExternalLink,
  Mail,
  KeyRound,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { StatusTag } from './Icons.tsx';
import { authFetch } from '../lib/firebase.ts';
import { logAdminAction } from '../lib/store.ts';

interface ServerIntegrationView {
  id: 'meta' | 'google_ads' | 'youtube_ads' | 'razorpay' | 'email' | 'otp' | 'whatsapp';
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

interface AdminIntegrationsCenterProps {
  actorUid: string;
  actorEmail: string;
  adminFetchFn?: (url: string, init?: RequestInit) => Promise<Response>;
}

export function AdminIntegrationsCenter({ actorUid, actorEmail, adminFetchFn }: AdminIntegrationsCenterProps) {
  const apiFetch = adminFetchFn || authFetch;
  const [providers, setProviders] = useState<ServerIntegrationView[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ServerIntegrationView['id']>('meta');
  const [busyAction, setBusyAction] = useState<string>('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err' | 'warn'; text: string } | null>(null);
  const [testEmailTo, setTestEmailTo] = useState(actorEmail || '');
  const [googleOauthUrl, setGoogleOauthUrl] = useState('');

  // Local editable form state per provider (secrets start empty so saved values are never exposed)
  const [metaPub, setMetaPub] = useState({ appId: '', adAccountId: '', businessPortfolioId: '', apiVersion: 'v21.0', permissionsStatus: 'Unverified' });
  const [metaSec, setMetaSec] = useState({ appSecret: '', accessToken: '' });

  const [googlePub, setGooglePub] = useState({ projectId: '', clientId: '', redirectUrl: '', customerId: '', managerCustomerId: '' });
  const [googleSec, setGoogleSec] = useState({ developerToken: '', clientSecret: '', refreshToken: '' });

  const [ytPub, setYtPub] = useState({ channelId: '', channelHandle: '' });

  const [rzpPub, setRzpPub] = useState({ keyId: '', mode: 'test', webhookUrl: '' });
  const [rzpSec, setRzpSec] = useState({ keySecret: '', webhookSecret: '' });

  const [emailPub, setEmailPub] = useState({ smtpHost: '', smtpPort: '587', smtpUser: '', senderEmail: '', senderName: 'Klik Ads' });
  const [emailSec, setEmailSec] = useState({ smtpPass: '' });

  const [otpPub, setOtpPub] = useState({ provider: '', senderId: '', apiEndpoint: '', expiryMinutes: '5', maxAttempts: '3', enabled: false });
  const [otpSec, setOtpSec] = useState({ apiKey: '' });

  const hydrateForms = (list: ServerIntegrationView[]) => {
    const byId = (id: ServerIntegrationView['id']) => list.find((p) => p.id === id);
    const meta = byId('meta');
    if (meta) {
      setMetaPub({
        appId: String(meta.publicFields.appId || ''),
        adAccountId: String(meta.publicFields.adAccountId || ''),
        businessPortfolioId: String(meta.publicFields.businessPortfolioId || ''),
        apiVersion: String(meta.publicFields.apiVersion || 'v21.0'),
        permissionsStatus: String(meta.publicFields.permissionsStatus || 'Unverified'),
      });
    }
    const g = byId('google_ads');
    if (g) {
      setGooglePub({
        projectId: String(g.publicFields.projectId || ''),
        clientId: String(g.publicFields.clientId || ''),
        redirectUrl: String(g.publicFields.redirectUrl || ''),
        customerId: String(g.publicFields.customerId || ''),
        managerCustomerId: String(g.publicFields.managerCustomerId || ''),
      });
    }
    const yt = byId('youtube_ads');
    if (yt) {
      setYtPub({
        channelId: String(yt.publicFields.channelId || ''),
        channelHandle: String(yt.publicFields.channelHandle || ''),
      });
    }
    const rzp = byId('razorpay');
    if (rzp) {
      setRzpPub({
        keyId: String(rzp.publicFields.keyId || ''),
        mode: String(rzp.publicFields.mode || 'test'),
        webhookUrl: String(rzp.publicFields.webhookUrl || ''),
      });
    }
    const em = byId('email');
    if (em) {
      setEmailPub({
        smtpHost: String(em.publicFields.smtpHost || ''),
        smtpPort: String(em.publicFields.smtpPort || '587'),
        smtpUser: String(em.publicFields.smtpUser || ''),
        senderEmail: String(em.publicFields.senderEmail || ''),
        senderName: String(em.publicFields.senderName || 'Klik Ads'),
      });
    }
    const otp = byId('otp');
    if (otp) {
      setOtpPub({
        provider: String(otp.publicFields.provider || ''),
        senderId: String(otp.publicFields.senderId || ''),
        apiEndpoint: String(otp.publicFields.apiEndpoint || ''),
        expiryMinutes: String(otp.publicFields.expiryMinutes || '5'),
        maxAttempts: String(otp.publicFields.maxAttempts || '3'),
        enabled: Boolean(otp.publicFields.enabled),
      });
    }
  };

  const fetchAll = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/admin/integrations');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load integrations.');
      const list = (data.providers || []) as ServerIntegrationView[];
      setProviders(list);
      hydrateForms(list);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Failed loading integration status.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchAll();
  }, []);

  const saveConfig = async (
    provider: ServerIntegrationView['id'],
    publicFields: Record<string, string | number | boolean>,
    secrets: Record<string, string>,
    clearSecrets: () => void,
  ) => {
    setBusyAction(`save-${provider}`);
    setFeedback(null);
    try {
      const res = await apiFetch(`/api/admin/integrations/${provider}`, {
        method: 'PUT',
        body: JSON.stringify({ publicFields, secrets }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed.');
      setProviders(data.providers || []);
      hydrateForms(data.providers || []);
      clearSecrets();
      await logAdminAction(actorUid, actorEmail, 'SAVE_INTEGRATION_CONFIG', `integration/${provider}`, 'Updated encrypted credentials (values masked)');
      setFeedback({ type: 'ok', text: data.message || 'Configuration saved and encrypted.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Unable to save configuration.' });
    } finally {
      setBusyAction('');
    }
  };

  const testConnection = async (provider: ServerIntegrationView['id']) => {
    setBusyAction(`test-${provider}`);
    setFeedback(null);
    try {
      const res = await apiFetch(`/api/admin/integrations/${provider}/test`, { method: 'POST' });
      const data = await res.json();
      if (data.providers) {
        setProviders(data.providers);
        hydrateForms(data.providers);
      }
      await logAdminAction(actorUid, actorEmail, 'TEST_INTEGRATION', `integration/${provider}`, `status=${data.status}`);
      setFeedback({
        type: data.ok ? 'ok' : data.status === 'pending_authorization' ? 'warn' : 'err',
        text: data.message || 'Connection test finished.',
      });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Connection test request failed.' });
    } finally {
      setBusyAction('');
    }
  };

  const disconnect = async (provider: ServerIntegrationView['id']) => {
    setBusyAction(`disc-${provider}`);
    setFeedback(null);
    try {
      const res = await apiFetch(`/api/admin/integrations/${provider}/disconnect`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Disconnect failed.');
      setProviders(data.providers || []);
      hydrateForms(data.providers || []);
      await logAdminAction(actorUid, actorEmail, 'DISCONNECT_INTEGRATION', `integration/${provider}`, 'Cleared stored secrets');
      setFeedback({ type: 'ok', text: data.message || 'Disconnected.' });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Disconnect failed.' });
    } finally {
      setBusyAction('');
    }
  };

  const buildGoogleOauth = async () => {
    setBusyAction('google-oauth');
    setFeedback(null);
    try {
      const res = await apiFetch('/api/admin/integrations/google/oauth-url', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not generate OAuth URL.');
      setGoogleOauthUrl(data.oauthUrl);
      setFeedback({ type: 'ok', text: data.note });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'OAuth URL error.' });
    } finally {
      setBusyAction('');
    }
  };

  const sendTestEmail = async () => {
    setBusyAction('send-email');
    setFeedback(null);
    try {
      const res = await apiFetch('/api/admin/integrations/email/send-test', {
        method: 'POST',
        body: JSON.stringify({ to: testEmailTo }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Test email failed.');
      setFeedback({ type: 'ok', text: data.message });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'SMTP test failed.' });
    } finally {
      setBusyAction('');
    }
  };

  const current = providers.find((p) => p.id === activeTab);
  const encryptionPersistent = providers[0]?.encryptionPersistent ?? true;

  if (loading) {
    return (
      <div className="klik-card-frame rounded-2xl p-10 text-center text-sm text-[#52658A] flex items-center justify-center gap-2">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading encrypted integration settings...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header & Encryption Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-[#0B1E4B]">API Configuration Center</h2>
          <p className="text-xs text-[#52658A]">
            Configure credentials securely from one panel. Secrets are encrypted with AES-256-GCM and never sent back to the browser.
          </p>
        </div>
        <button
          type="button"
          onClick={fetchAll}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#D7E5FB] text-xs font-bold text-[#0B1E4B] hover:bg-[#EAF3FF] cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh Status
        </button>
      </div>

      {!encryptionPersistent && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900 flex items-start gap-2.5">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
          <div>
            <strong>Server Encryption Key Recommended:</strong> Set <code className="font-mono font-bold">CREDENTIALS_ENCRYPTION_KEY</code> in Railway / Hostinger environment variables so encrypted secrets stay decryptable across server restarts.
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`rounded-xl px-4 py-3 text-xs font-semibold border flex items-start justify-between gap-3 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : feedback.type === 'warn'
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-start gap-2">
            {feedback.type === 'ok' ? <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" /> : <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />}
            <span>{feedback.text}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)} className="font-bold cursor-pointer">×</button>
        </div>
      )}

      {/* Overview Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
        {providers.map((p) => {
          const selected = activeTab === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setActiveTab(p.id);
                setFeedback(null);
              }}
              className={`text-left rounded-2xl p-4 border transition-all cursor-pointer ${
                selected
                  ? 'bg-[#F0F6FF] border-[#0B5CFF] ring-2 ring-[#0B5CFF]/20'
                  : 'bg-white border-[#D7E5FB] hover:border-[#0B5CFF]/40'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="font-extrabold text-sm text-[#0B1E4B] leading-snug">{p.name}</div>
                <StatusTag status={p.status} />
              </div>
              <p className="text-[11px] text-[#52658A] mt-2 line-clamp-2">{p.lastTestMessage}</p>
              {p.missingRequirements.length > 0 && (
                <div className="mt-2 text-[10.5px] font-semibold text-amber-800">
                  Missing: {p.missingRequirements.slice(0, 2).join(', ')}{p.missingRequirements.length > 2 ? ` +${p.missingRequirements.length - 2}` : ''}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Active Configuration Form */}
      {current && (
        <div className="klik-card-frame rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#E6EFFC]">
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h3 className="text-lg font-extrabold text-[#0B1E4B]">{current.name}</h3>
                <StatusTag status={current.status} />
              </div>
              <p className="text-xs text-[#425882] mt-1 max-w-2xl leading-relaxed">{current.complianceNote}</p>
              {current.lastCheckedAt && (
                <div className="text-[11px] text-[#52658A] mt-1">
                  Last checked: {new Date(current.lastCheckedAt).toLocaleString()} {current.updatedBy ? `· Updated by ${current.updatedBy}` : ''}
                </div>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
              <ShieldCheck className="h-3.5 w-3.5" />
              AES-256-GCM Encrypted
            </div>
          </div>

          {current.id === 'meta' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <Field label="Meta App ID" value={metaPub.appId} onChange={(v) => setMetaPub({ ...metaPub, appId: v })} placeholder="e.g. 123456789012345" />
                <SecretField label="Meta App Secret" mask={current.secretMasks.appSecret} value={metaSec.appSecret} onChange={(v) => setMetaSec({ ...metaSec, appSecret: v })} placeholder="Leave blank to keep saved secret" />
                <SecretField label="Meta Access Token (System User / OAuth)" mask={current.secretMasks.accessToken} value={metaSec.accessToken} onChange={(v) => setMetaSec({ ...metaSec, accessToken: v })} placeholder="EAAG..." />
                <Field label="Meta Ad Account ID" value={metaPub.adAccountId} onChange={(v) => setMetaPub({ ...metaPub, adAccountId: v })} placeholder="e.g. 1234567890 (without act_)" />
                <Field label="Meta Business Portfolio ID" value={metaPub.businessPortfolioId} onChange={(v) => setMetaPub({ ...metaPub, businessPortfolioId: v })} placeholder="e.g. 9876543210" />
                <Field label="Graph API Version" value={metaPub.apiVersion} onChange={(v) => setMetaPub({ ...metaPub, apiVersion: v })} placeholder="v21.0" />
              </div>
              <div className="text-xs text-[#425882] bg-[#F4F8FF] border border-[#DCEAFE] rounded-xl px-4 py-2.5">
                <strong>Permissions Status:</strong> {metaPub.permissionsStatus}
              </div>
              <ActionRow
                busy={busyAction}
                provider="meta"
                onSave={() => saveConfig('meta', metaPub, metaSec, () => setMetaSec({ appSecret: '', accessToken: '' }))}
                onTest={() => testConnection('meta')}
                onDisconnect={() => disconnect('meta')}
              />
            </div>
          )}

          {current.id === 'google_ads' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <Field label="Google Cloud Project ID" value={googlePub.projectId} onChange={(v) => setGooglePub({ ...googlePub, projectId: v })} placeholder="my-gcp-project" />
                <SecretField label="Google Ads Developer Token" mask={current.secretMasks.developerToken} value={googleSec.developerToken} onChange={(v) => setGoogleSec({ ...googleSec, developerToken: v })} placeholder="Leave blank to keep saved" />
                <Field label="OAuth Client ID" value={googlePub.clientId} onChange={(v) => setGooglePub({ ...googlePub, clientId: v })} placeholder="xxx.apps.googleusercontent.com" />
                <SecretField label="OAuth Client Secret" mask={current.secretMasks.clientSecret} value={googleSec.clientSecret} onChange={(v) => setGoogleSec({ ...googleSec, clientSecret: v })} placeholder="GOCSPX-..." />
                <Field label="OAuth Redirect URL" value={googlePub.redirectUrl} onChange={(v) => setGooglePub({ ...googlePub, redirectUrl: v })} placeholder="https://yourdomain.com/api/oauth/google-ads/callback" />
                <SecretField label="OAuth Refresh Token" mask={current.secretMasks.refreshToken} value={googleSec.refreshToken} onChange={(v) => setGoogleSec({ ...googleSec, refreshToken: v })} placeholder="1//0..." />
                <Field label="Google Ads Customer ID" value={googlePub.customerId} onChange={(v) => setGooglePub({ ...googlePub, customerId: v })} placeholder="123-456-7890" />
                <Field label="Manager Customer ID (MCC, optional)" value={googlePub.managerCustomerId} onChange={(v) => setGooglePub({ ...googlePub, managerCustomerId: v })} placeholder="987-654-3210" />
              </div>
              {googleOauthUrl && (
                <div className="rounded-xl bg-[#F0F6FF] border border-[#BFD5F8] p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="font-semibold text-[#0B1E4B]">Official Google OAuth consent URL ready (direct advertiser authorization):</span>
                  <a href={googleOauthUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-bold text-[#0B5CFF] hover:underline">
                    Open Google Authorization <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              )}
              <ActionRow
                busy={busyAction}
                provider="google_ads"
                onSave={() => saveConfig('google_ads', googlePub, googleSec, () => setGoogleSec({ developerToken: '', clientSecret: '', refreshToken: '' }))}
                onTest={() => testConnection('google_ads')}
                onDisconnect={() => disconnect('google_ads')}
                extra={
                  <button
                    type="button"
                    disabled={busyAction === 'google-oauth'}
                    onClick={buildGoogleOauth}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#0B5CFF] bg-white text-[#0B5CFF] text-xs font-bold hover:bg-[#EAF3FF] cursor-pointer"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Connect Google (OAuth)
                  </button>
                }
              />
            </div>
          )}

          {current.id === 'youtube_ads' && (
            <div className="space-y-4">
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900">
                <strong>Important:</strong> YouTube Ads run exclusively through your authorized Google Ads API account. Linking a YouTube Channel ID here never launches or claims an ad is running.
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <Field label="YouTube Channel ID" value={ytPub.channelId} onChange={(v) => setYtPub({ ...ytPub, channelId: v })} placeholder="UCxxxxxxxxxxxxxxxx" />
                <Field label="YouTube Channel Handle" value={ytPub.channelHandle} onChange={(v) => setYtPub({ ...ytPub, channelHandle: v })} placeholder="@klikads" />
              </div>
              <ActionRow
                busy={busyAction}
                provider="youtube_ads"
                onSave={() => saveConfig('youtube_ads', ytPub, {}, () => undefined)}
                onTest={() => testConnection('youtube_ads')}
                onDisconnect={() => disconnect('youtube_ads')}
              />
            </div>
          )}

          {current.id === 'razorpay' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <Field label="Razorpay Key ID" value={rzpPub.keyId} onChange={(v) => setRzpPub({ ...rzpPub, keyId: v })} placeholder="rzp_test_... or rzp_live_..." />
                <SecretField label="Razorpay Key Secret" mask={current.secretMasks.keySecret} value={rzpSec.keySecret} onChange={(v) => setRzpSec({ ...rzpSec, keySecret: v })} placeholder="Leave blank to keep saved secret" />
                <SecretField label="Webhook Secret" mask={current.secretMasks.webhookSecret} value={rzpSec.webhookSecret} onChange={(v) => setRzpSec({ ...rzpSec, webhookSecret: v })} placeholder="whsec_..." />
                <Field label="Webhook URL" value={rzpPub.webhookUrl} onChange={(v) => setRzpPub({ ...rzpPub, webhookUrl: v })} placeholder="https://yourdomain.com/api/webhooks/razorpay" />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => saveConfig('razorpay', { ...rzpPub, mode: 'test' }, rzpSec, () => setRzpSec({ keySecret: '', webhookSecret: '' }))}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold border cursor-pointer ${
                    rzpPub.mode === 'test' ? 'bg-amber-50 border-amber-300 text-amber-900' : 'bg-white border-[#D7E5FB] text-[#425882]'
                  }`}
                >
                  Enable Test Mode
                </button>
                <button
                  type="button"
                  onClick={() => saveConfig('razorpay', { ...rzpPub, mode: 'live' }, rzpSec, () => setRzpSec({ keySecret: '', webhookSecret: '' }))}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold border cursor-pointer ${
                    rzpPub.mode === 'live' ? 'bg-emerald-50 border-emerald-300 text-emerald-900' : 'bg-white border-[#D7E5FB] text-[#425882]'
                  }`}
                >
                  Enable Live Mode
                </button>
              </div>
              <ActionRow
                busy={busyAction}
                provider="razorpay"
                onSave={() => saveConfig('razorpay', rzpPub, rzpSec, () => setRzpSec({ keySecret: '', webhookSecret: '' }))}
                onTest={() => testConnection('razorpay')}
                onDisconnect={() => disconnect('razorpay')}
              />
            </div>
          )}

          {current.id === 'email' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <Field label="SMTP Host" value={emailPub.smtpHost} onChange={(v) => setEmailPub({ ...emailPub, smtpHost: v })} placeholder="smtp.hostinger.com" />
                <Field label="SMTP Port" value={emailPub.smtpPort} onChange={(v) => setEmailPub({ ...emailPub, smtpPort: v })} placeholder="587 or 465" />
                <Field label="SMTP Username" value={emailPub.smtpUser} onChange={(v) => setEmailPub({ ...emailPub, smtpUser: v })} placeholder="support@klikads.in" />
                <SecretField label="SMTP Password" mask={current.secretMasks.smtpPass} value={emailSec.smtpPass} onChange={(v) => setEmailSec({ ...emailSec, smtpPass: v })} placeholder="Leave blank to keep saved" />
                <Field label="Sender Email" value={emailPub.senderEmail} onChange={(v) => setEmailPub({ ...emailPub, senderEmail: v })} placeholder="no-reply@klikads.in" />
                <Field label="Sender Name" value={emailPub.senderName} onChange={(v) => setEmailPub({ ...emailPub, senderName: v })} placeholder="Klik Ads" />
              </div>
              <div className="flex flex-wrap items-center gap-2 bg-[#F4F8FF] border border-[#DCEAFE] rounded-xl p-3">
                <input
                  value={testEmailTo}
                  onChange={(e) => setTestEmailTo(e.target.value)}
                  placeholder="Recipient email for test"
                  className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-[#C6DAF9] bg-white text-xs"
                />
                <button
                  type="button"
                  disabled={busyAction === 'send-email'}
                  onClick={sendTestEmail}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B1E4B] text-white text-xs font-bold cursor-pointer"
                >
                  <Mail className="h-3.5 w-3.5" />
                  Send Test Email
                </button>
              </div>
              <ActionRow
                busy={busyAction}
                provider="email"
                onSave={() => saveConfig('email', { ...emailPub, smtpPort: Number(emailPub.smtpPort) || 587 }, emailSec, () => setEmailSec({ smtpPass: '' }))}
                onTest={() => testConnection('email')}
                onDisconnect={() => disconnect('email')}
              />
            </div>
          )}

          {current.id === 'otp' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-bold text-[#0B1E4B] mb-1">OTP Provider</label>
                  <select value={otpPub.provider} onChange={(e) => setOtpPub({ ...otpPub, provider: e.target.value })} className="w-full px-3 py-2.5 rounded-xl border border-[#C6DAF9] bg-white">
                    <option value="">Not Configured</option>
                    <option value="msg91">MSG91</option>
                    <option value="twilio">Twilio</option>
                    <option value="fast2sms">Fast2SMS</option>
                    <option value="custom">Custom HTTPS Provider</option>
                  </select>
                </div>
                <SecretField label="API Key" mask={current.secretMasks.apiKey} value={otpSec.apiKey} onChange={(v) => setOtpSec({ ...otpSec, apiKey: v })} placeholder="Leave blank to keep saved" />
                <Field label="Sender ID" value={otpPub.senderId} onChange={(v) => setOtpPub({ ...otpPub, senderId: v })} placeholder="KLIKAD" />
                <Field label="API Endpoint (HTTPS)" value={otpPub.apiEndpoint} onChange={(v) => setOtpPub({ ...otpPub, apiEndpoint: v })} placeholder="https://control.msg91.com/api/v5/otp" />
                <Field label="OTP Expiry (Minutes)" value={otpPub.expiryMinutes} onChange={(v) => setOtpPub({ ...otpPub, expiryMinutes: v })} placeholder="5" />
                <Field label="Max Verification Attempts" value={otpPub.maxAttempts} onChange={(v) => setOtpPub({ ...otpPub, maxAttempts: v })} placeholder="3" />
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#0B1E4B] bg-[#F4F8FF] border border-[#DCEAFE] rounded-xl px-4 py-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={otpPub.enabled}
                  onChange={(e) => setOtpPub({ ...otpPub, enabled: e.target.checked })}
                  className="accent-[#0B5CFF] h-4 w-4"
                />
                Enable OTP Login (keep OFF until provider test succeeds)
              </label>
              <ActionRow
                busy={busyAction}
                provider="otp"
                onSave={() => saveConfig('otp', { ...otpPub, expiryMinutes: Number(otpPub.expiryMinutes) || 5, maxAttempts: Number(otpPub.maxAttempts) || 3 }, otpSec, () => setOtpSec({ apiKey: '' }))}
                onTest={() => testConnection('otp')}
                onDisconnect={() => disconnect('otp')}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="block font-bold text-[#0B1E4B] mb-1">{label}</label>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full px-3 py-2.5 rounded-xl border border-[#C6DAF9] bg-white text-xs text-[#0B1E4B] focus:border-[#0B5CFF] focus:outline-none"
      />
    </div>
  );
}

function SecretField({
  label,
  value,
  mask,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  mask?: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-1">
        <label className="font-bold text-[#0B1E4B]">{label}</label>
        {mask && <span className="font-mono text-[10px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">Saved: {mask}</span>}
      </div>
      <input
        type="password"
        autoComplete="new-password"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={mask ? 'Leave blank to keep saved value' : placeholder}
        className="w-full px-3 py-2.5 rounded-xl border border-[#C6DAF9] bg-white text-xs text-[#0B1E4B] focus:border-[#0B5CFF] focus:outline-none"
      />
    </div>
  );
}

function ActionRow({
  busy,
  provider,
  onSave,
  onTest,
  onDisconnect,
  extra,
}: {
  busy: string;
  provider: string;
  onSave: () => void;
  onTest: () => void;
  onDisconnect: () => void;
  extra?: React.ReactNode;
}) {
  return (
    <div className="pt-4 border-t border-[#E6EFFC] flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={Boolean(busy)}
          onClick={onSave}
          className="klik-btn-primary inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-white text-xs font-bold cursor-pointer disabled:opacity-60"
        >
          {busy === `save-${provider}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          Save Configuration
        </button>
        <button
          type="button"
          disabled={Boolean(busy)}
          onClick={onTest}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0B1E4B] hover:bg-[#132C6B] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
        >
          {busy === `test-${provider}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
          Test Connection
        </button>
        {extra}
      </div>
      <button
        type="button"
        disabled={Boolean(busy)}
        onClick={onDisconnect}
        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer disabled:opacity-60"
      >
        <Unplug className="h-3.5 w-3.5" />
        Disconnect
      </button>
    </div>
  );
}
