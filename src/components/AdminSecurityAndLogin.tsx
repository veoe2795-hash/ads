import { useEffect, useState, type FormEvent } from 'react';
import {
  ShieldCheck,
  KeyRound,
  Mail,
  Smartphone,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  LogOut,
  Save,
  Link2,
  Database,
} from 'lucide-react';
import { StatusTag } from './Icons.tsx';
import { checkFirestoreConnection } from '../firebase/firebase.js';

export type AdminFetchFn = (url: string, init?: RequestInit) => Promise<Response>;

interface LoginPolicyState {
  emailLoginEnabled: boolean;
  otpLoginEnabled: boolean;
  googleLoginEnabled: boolean;
  otpResendCooldownSeconds: number;
  otpProviderConfigured?: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

interface SecurityEvent {
  at: string;
  event: string;
  actor: string;
  ip: string;
  details: string;
}

interface AdminMeResponse {
  email: string;
  source: 'env' | 'store';
  envManaged: boolean;
  activeSessionCount: number;
  expiresAt?: string;
}

export function AdminLoginSettingsView({
  adminFetch,
  onSyncPublicFlags,
  onOpenIntegrations,
}: {
  adminFetch: AdminFetchFn;
  onSyncPublicFlags: (flags: { emailLoginEnabled: boolean; otpLoginEnabled: boolean }) => Promise<void>;
  onOpenIntegrations: () => void;
}) {
  const [policy, setPolicy] = useState<LoginPolicyState>({
    emailLoginEnabled: true,
    otpLoginEnabled: false,
    googleLoginEnabled: true,
    otpResendCooldownSeconds: 60,
    otpProviderConfigured: false,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err' | 'warn'; text: string } | null>(null);

  const loadPolicy = async () => {
    setLoading(true);
    try {
      const res = await adminFetch('/api/admin/login-policy');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load login settings.');
      setPolicy({
        emailLoginEnabled: Boolean(data.emailLoginEnabled),
        otpLoginEnabled: Boolean(data.otpLoginEnabled),
        googleLoginEnabled: data.googleLoginEnabled !== false,
        otpResendCooldownSeconds: Number(data.otpResendCooldownSeconds) || 60,
        otpProviderConfigured: Boolean(data.otpProviderConfigured),
        updatedAt: data.updatedAt,
        updatedBy: data.updatedBy,
      });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Unable to fetch login policy.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPolicy();
  }, []);

  const handleSave = async () => {
    setMsg(null);
    if (!policy.emailLoginEnabled && !policy.otpLoginEnabled) {
      setMsg({
        type: 'err',
        text: 'Guardrail blocked: Email Login and OTP Login cannot both be turned OFF at the same time.',
      });
      return;
    }
    setSaving(true);
    try {
      const res = await adminFetch('/api/admin/login-policy', {
        method: 'PUT',
        body: JSON.stringify({
          emailLoginEnabled: policy.emailLoginEnabled,
          otpLoginEnabled: policy.otpLoginEnabled,
          googleLoginEnabled: policy.googleLoginEnabled,
          otpResendCooldownSeconds: Math.max(15, Math.min(300, Number(policy.otpResendCooldownSeconds) || 60)),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: 'err', text: data.error || 'Failed to update login policy.' });
        return;
      }
      setPolicy((prev) => ({ ...prev, ...data }));
      try {
        await onSyncPublicFlags({
          emailLoginEnabled: Boolean(data.emailLoginEnabled),
          otpLoginEnabled: Boolean(data.otpLoginEnabled),
        });
      } catch {
        // Non-fatal if owner Firebase session isn't linked yet; server policy is authoritative
      }
      setMsg({ type: 'ok', text: 'Customer login methods updated and enforced on the server.' });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Save failed.' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="klik-card-frame rounded-2xl p-10 text-center text-xs text-[#52658A] flex items-center justify-center gap-2">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading login management policy...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-[#0B1E4B]">Customer Login Management</h2>
          <p className="text-xs text-[#52658A]">
            Control Email, OTP, and Google login independently. Private Owner Admin login always stays separate and protected.
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="klik-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-white text-xs font-bold cursor-pointer disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save Login Policy
        </button>
      </div>

      {msg && (
        <div
          className={`rounded-xl px-4 py-3 text-xs font-semibold border flex items-start gap-2 ${
            msg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : msg.type === 'warn'
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {msg.type === 'ok' ? <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" /> : <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />}
          <span>{msg.text}</span>
        </div>
      )}

      {!policy.emailLoginEnabled && !policy.otpLoginEnabled && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-semibold text-rose-800 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          You cannot disable both Email Login and OTP Login simultaneously. Keep at least one enabled.
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Email Login Toggle */}
        <div className="klik-card-frame rounded-2xl p-5 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-[#EAF3FF] text-[#0B5CFF] flex items-center justify-center">
                <Mail className="h-4.5 w-4.5" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm text-[#0B1E4B]">Email Login</h3>
                <p className="text-[11px] text-[#52658A]">Default: ON</p>
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={policy.emailLoginEnabled}
                onChange={(e) => setPolicy({ ...policy, emailLoginEnabled: e.target.checked })}
                className="h-4 w-4 accent-[#0B5CFF]"
              />
              {policy.emailLoginEnabled ? 'ON' : 'OFF'}
            </label>
          </div>
          <p className="text-xs text-[#425882] leading-relaxed">
            When turned OFF, customer email/password sign-in is hidden on the website and blocked by the backend endpoint. Admin owner authentication remains unaffected.
          </p>
        </div>

        {/* OTP Login Toggle */}
        <div className="klik-card-frame rounded-2xl p-5 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-[#EAF3FF] text-[#0B5CFF] flex items-center justify-center">
                <Smartphone className="h-4.5 w-4.5" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm text-[#0B1E4B]">OTP Login (Mobile SMS)</h3>
                <p className="text-[11px] text-[#52658A]">Default: OFF</p>
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={policy.otpLoginEnabled}
                onChange={(e) => setPolicy({ ...policy, otpLoginEnabled: e.target.checked })}
                className="h-4 w-4 accent-[#0B5CFF]"
              />
              {policy.otpLoginEnabled ? 'ON' : 'OFF'}
            </label>
          </div>
          {!policy.otpProviderConfigured && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] text-amber-900">
              SMS provider is not configured yet. Server blocks enabling OTP until valid provider keys are saved in{' '}
              <button type="button" onClick={onOpenIntegrations} className="font-bold underline cursor-pointer">
                API Integrations
              </button>
              .
            </div>
          )}
          <div className="flex items-center justify-between gap-3 pt-1 text-xs">
            <span className="font-semibold text-[#0B1E4B]">Resend Cooldown (seconds)</span>
            <input
              type="number"
              min={15}
              max={300}
              value={policy.otpResendCooldownSeconds}
              onChange={(e) => setPolicy({ ...policy, otpResendCooldownSeconds: Number(e.target.value) })}
              className="w-24 px-2.5 py-1.5 rounded-lg border border-[#C6DAF9] text-right font-bold tabular-nums"
            />
          </div>
        </div>

        {/* Google Login Toggle */}
        <div className="klik-card-frame rounded-2xl p-5 space-y-3 md:col-span-2">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-extrabold text-sm text-[#0B1E4B]">Continue with Google (Customers)</h3>
              <p className="text-xs text-[#52658A]">Allow customers to sign in securely with their verified Google account.</p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={policy.googleLoginEnabled}
                onChange={(e) => setPolicy({ ...policy, googleLoginEnabled: e.target.checked })}
                className="h-4 w-4 accent-[#0B5CFF]"
              />
              {policy.googleLoginEnabled ? 'ON' : 'OFF'}
            </label>
          </div>
        </div>
      </div>

      {policy.updatedAt && (
        <div className="text-[11px] text-[#52658A]">
          Last updated: {new Date(policy.updatedAt).toLocaleString()} {policy.updatedBy ? `by ${policy.updatedBy}` : ''}
        </div>
      )}
    </div>
  );
}

export function AdminSecurityView({
  adminFetch,
  adminEmail,
  firebaseOwnerLinked,
  onLinkFirebaseOwner,
}: {
  adminFetch: AdminFetchFn;
  adminEmail: string;
  firebaseOwnerLinked: boolean;
  onLinkFirebaseOwner: () => void;
}) {
  const [me, setMe] = useState<AdminMeResponse | null>(null);
  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [fbStatus, setFbStatus] = useState<{
    connected: boolean;
    projectId: string;
    databaseId: string;
    errorCode?: string;
    errorMessage?: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadSecurity = async () => {
    setLoading(true);
    try {
      const [meRes, evRes, conn] = await Promise.all([
        adminFetch('/api/admin/auth/me'),
        adminFetch('/api/admin/security/events'),
        checkFirestoreConnection(),
      ]);
      if (meRes.ok) {
        setMe(await meRes.json());
      }
      if (evRes.ok) {
        const data = await evRes.json();
        setEvents(data.events || []);
      }
      setFbStatus(conn);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSecurity();
  }, []);

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (newPassword.length < 10) {
      setMsg({ type: 'err', text: 'New password must be at least 10 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setMsg({ type: 'err', text: 'New passwords do not match.' });
      return;
    }
    setBusy(true);
    try {
      const res = await adminFetch('/api/admin/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: 'err', text: data.error || 'Password change failed.' });
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setMsg({ type: 'ok', text: data.message || 'Owner password updated. Other sessions revoked.' });
      await loadSecurity();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Unable to update password.' });
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeOthers = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await adminFetch('/api/admin/auth/revoke-others', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not revoke sessions.');
      setMsg({ type: 'ok', text: data.message || 'Other sessions signed out.' });
      await loadSecurity();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Action failed.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-[#0B1E4B]">Owner Security &amp; Access Control</h2>
          <p className="text-xs text-[#52658A]">
            Manage owner password, active sessions, database access link, and server security activity.
          </p>
        </div>
        <button
          type="button"
          onClick={loadSecurity}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#D7E5FB] text-xs font-bold text-[#0B1E4B] hover:bg-[#EAF3FF] cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {msg && (
        <div
          className={`rounded-xl px-4 py-3 text-xs font-semibold border ${
            msg.type === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="klik-card-frame rounded-2xl p-4 space-y-1">
          <div className="text-[11px] font-semibold text-[#52658A]">Owner Account</div>
          <div className="font-mono text-xs font-bold text-[#0B1E4B] truncate">{me?.email || adminEmail}</div>
          <div className="pt-1">
            <StatusTag status={me?.envManaged ? 'connected' : 'active'} />
            <span className="ml-2 text-[10.5px] text-[#52658A]">
              {me?.envManaged ? 'Env var controlled' : 'Scrypt hash vault'}
            </span>
          </div>
        </div>
        <div className="klik-card-frame rounded-2xl p-4 space-y-2">
          <div className="text-[11px] font-semibold text-[#52658A]">Active Admin Sessions</div>
          <div className="text-2xl font-extrabold text-[#0B1E4B] tabular-nums">{me?.activeSessionCount ?? 1}</div>
          <button
            type="button"
            disabled={busy}
            onClick={handleRevokeOthers}
            className="inline-flex items-center gap-1 text-xs font-bold text-rose-700 hover:underline cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out other sessions
          </button>
        </div>
        <div className="klik-card-frame rounded-2xl p-4 space-y-2">
          <div className="text-[11px] font-semibold text-[#52658A]">Firestore Database Session</div>
          <div className="text-xs font-bold text-[#0B1E4B]">
            {firebaseOwnerLinked ? 'Owner Google session linked' : 'Not linked yet'}
          </div>
          {!firebaseOwnerLinked && (
            <button
              type="button"
              onClick={onLinkFirebaseOwner}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#0B5CFF] hover:underline cursor-pointer"
            >
              <Link2 className="h-3.5 w-3.5" />
              Link Owner Google Account
            </button>
          )}
        </div>
      </div>

      {/* Live Firebase Project & Firestore Connection Check (honest real-time probe) */}
      <div className="klik-card-frame rounded-2xl p-4 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#0B1E4B]">
            <Database className="h-4 w-4 text-[#0B5CFF]" />
            Firebase Project Connection
            {fbStatus && (
              <span
                className={`text-[10.5px] font-bold px-2 py-0.5 rounded-full ${
                  fbStatus.connected
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                }`}
              >
                {fbStatus.connected ? 'Reachable' : 'Not Reachable'}
              </span>
            )}
          </div>
          <p className="text-[11.5px] text-[#52658A]">
            Project: <span className="font-mono font-semibold text-[#0B1E4B]">{fbStatus?.projectId || 'Checking...'}</span>
            {' · '}Database: <span className="font-mono font-semibold text-[#0B1E4B]">{fbStatus?.databaseId || '(default)'}</span>
            {' · '}Config file: <span className="font-mono text-[#0B1E4B]">src/firebase/firebase.js</span>
          </p>
          {fbStatus && !fbStatus.connected && (
            <p className="text-[11.5px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2 mt-1.5">
              <strong>Firestore Error [{fbStatus.errorCode}]:</strong> {fbStatus.errorMessage} — Ensure the{' '}
              <span className="font-mono">(default)</span> Firestore database is created in Firebase Console and rules from{' '}
              <span className="font-mono">firestore.rules</span> are published.
            </p>
          )}
        </div>
      </div>

      {/* Password Change Form */}
      <form onSubmit={handleChangePassword} className="klik-card-frame rounded-2xl p-5 space-y-4 max-w-xl">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4.5 w-4.5 text-[#0B5CFF]" />
          <h3 className="font-extrabold text-sm text-[#0B1E4B]">Change Owner Admin Password</h3>
        </div>
        {me?.envManaged && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900">
            <code className="font-mono font-bold">ADMIN_OWNER_PASSWORD</code> environment variable is active on the server. Update it in your hosting dashboard to rotate the password.
          </div>
        )}
        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-bold text-[#0B1E4B] mb-1">Current Password</label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-[#C6DAF9]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#0B1E4B] mb-1">New Password (10+ chars)</label>
              <input
                type="password"
                required
                minLength={10}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-[#C6DAF9]"
              />
            </div>
            <div>
              <label className="block font-bold text-[#0B1E4B] mb-1">Confirm New Password</label>
              <input
                type="password"
                required
                minLength={10}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-[#C6DAF9]"
              />
            </div>
          </div>
        </div>
        <button
          type="submit"
          disabled={busy || Boolean(me?.envManaged)}
          className="klik-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-white text-xs font-bold cursor-pointer disabled:opacity-50"
        >
          <ShieldCheck className="h-4 w-4" />
          Update Password
        </button>
      </form>

      {/* Server Security Events */}
      <div className="klik-card-frame rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#DCEAFE] font-extrabold text-sm text-[#0B1E4B]">
          Recent Server Security Activity
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#F4F8FF] text-[#425882] font-bold">
              <tr>
                <th className="px-4 py-2.5">Time</th>
                <th className="px-4 py-2.5">Event</th>
                <th className="px-4 py-2.5">Actor</th>
                <th className="px-4 py-2.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF3FC]">
              {events.map((ev, i) => (
                <tr key={`${ev.at}-${i}`}>
                  <td className="px-4 py-2.5 whitespace-nowrap text-[#52658A] tabular-nums">
                    {new Date(ev.at).toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5 font-mono font-semibold text-[#0B1E4B]">{ev.event}</td>
                  <td className="px-4 py-2.5 text-[#52658A]">{ev.actor}</td>
                  <td className="px-4 py-2.5 text-[#425882]">{ev.details}</td>
                </tr>
              ))}
              {events.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-[#52658A]">
                    No security events recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
