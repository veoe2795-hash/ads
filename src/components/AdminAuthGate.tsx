import { useEffect, useState, type FormEvent } from 'react';
import {
  ShieldCheck,
  Lock,
  KeyRound,
  Mail,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  ArrowLeft,
  LifeBuoy,
} from 'lucide-react';
import { auth, signInWithGoogle } from '../lib/firebase.ts';

export interface AdminAuthSession {
  token: string;
  email: string;
  source: 'env' | 'store';
  expiresAt: string;
}

interface AuthStatusResponse {
  configured: boolean;
  needsSetup: boolean;
  envManaged: boolean;
  recoveryCodeConfigured: boolean;
  ownerEmailHint: string;
}

interface AdminAuthGateProps {
  onAuthenticated: (session: AdminAuthSession) => void;
  onExit: () => void;
}

export function AdminAuthGate({ onAuthenticated, onExit }: AdminAuthGateProps) {
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [status, setStatus] = useState<AuthStatusResponse | null>(null);
  const [mode, setMode] = useState<'login' | 'setup' | 'recover'>('login');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const loadStatus = async () => {
    setLoadingStatus(true);
    setError('');
    try {
      const res = await fetch('/api/admin/auth/status');
      const data = (await res.json()) as AuthStatusResponse & { error?: string };
      if (!res.ok) throw new Error(data.error || 'Could not verify admin authentication status.');
      setStatus(data);
      if (data.needsSetup) {
        setMode('setup');
      } else {
        setMode('login');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach admin authentication service.');
    } finally {
      setLoadingStatus(false);
    }
  };

  useEffect(() => {
    void loadStatus();
  }, []);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setInfo('');
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Invalid owner credentials.');
        return;
      }
      setPassword('');
      onAuthenticated({
        token: data.token,
        email: data.email,
        source: data.source || 'store',
        expiresAt: data.expiresAt,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error during admin login.');
    } finally {
      setBusy(false);
    }
  };

  const handleSetup = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (password.length < 10) {
      setError('Owner password must be at least 10 characters with uppercase, lowercase, and numbers.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/admin/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not complete initial setup.');
        return;
      }
      setPassword('');
      setConfirmPassword('');
      onAuthenticated({
        token: data.token,
        email: data.email,
        source: 'store',
        expiresAt: data.expiresAt,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error during setup.');
    } finally {
      setBusy(false);
    }
  };

  const handleRecoverWithCode = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (newPassword.length < 10) {
      setError('New password must be at least 10 characters.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/admin/auth/recover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          recoveryCode: recoveryCode.trim(),
          newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Password recovery failed.');
        return;
      }
      setRecoveryCode('');
      setNewPassword('');
      setInfo(data.message || 'Owner password reset. Sign in with your new password.');
      setMode('login');
      await loadStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error during recovery.');
    } finally {
      setBusy(false);
    }
  };

  const handleRecoverWithGoogle = async () => {
    setError('');
    setInfo('');
    if (newPassword.length < 10) {
      setError('Enter your new password (10+ characters) before verifying with Google.');
      return;
    }
    setBusy(true);
    try {
      const cred = await signInWithGoogle();
      const idToken = await cred.user.getIdToken(true);
      const res = await fetch('/api/admin/auth/recover', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          email: cred.user.email || email.trim(),
          newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Google recovery verification failed.');
        return;
      }
      setNewPassword('');
      setInfo(data.message || 'Owner password reset via verified owner Google session.');
      setMode('login');
      await loadStatus();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google verification failed.';
      setError(msg.includes('popup-closed') ? 'Verification popup was closed.' : msg);
    } finally {
      setBusy(false);
    }
  };

  const handleEnterWithOwnerGoogle = async () => {
    setError('');
    setInfo('');
    setBusy(true);
    try {
      let current = auth.currentUser;
      if (!current) {
        const cred = await signInWithGoogle();
        current = cred.user;
      }
      const idToken = await current.getIdToken(true);
      const res = await fetch('/api/admin/auth/me', {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || 'Signed-in Google account is not the authorized website owner.');
        return;
      }
      const me = await res.json();
      onAuthenticated({
        token: idToken,
        email: me.email || current.email || '',
        source: 'env',
        expiresAt: new Date(Date.now() + 55 * 60 * 1000).toISOString(),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Owner Google sign-in failed.';
      setError(msg.includes('popup-closed') ? 'Sign-in window closed.' : msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#071940] flex flex-col items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,#1543A8_0%,#071940_62%)] opacity-80 pointer-events-none" />

      <div className="relative w-full max-w-[460px] space-y-4 animate-klik-enter">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-200 hover:text-white cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to public website
        </button>

        <div className="bg-white rounded-2xl shadow-2xl border border-white/20 overflow-hidden">
          <div className="bg-gradient-to-r from-[#0B1E4B] to-[#0B5CFF] px-6 py-5 text-white">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-sky-200 mb-1">
              <ShieldCheck className="h-3.5 w-3.5" />
              Private Owner Control Center
            </div>
            <h1 className="text-xl font-extrabold">
              {mode === 'setup'
                ? 'Initial Owner Admin Setup'
                : mode === 'recover'
                ? 'Owner Password Recovery'
                : 'Owner Admin Sign In'}
            </h1>
            <p className="text-xs text-blue-100 mt-1">
              {mode === 'setup'
                ? 'Claim your private owner account with a strong password. This form disappears once configured.'
                : mode === 'recover'
                ? 'Reset owner access using your server recovery code or verified owner Google account.'
                : 'Separate from customer accounts. Protected with scrypt hashing, rate limiting, and expiring sessions.'}
            </p>
          </div>

          <div className="p-6 space-y-4">
            {loadingStatus ? (
              <div className="py-10 flex items-center justify-center gap-2 text-xs font-semibold text-[#52658A]">
                <Loader2 className="h-4 w-4 animate-spin text-[#0B5CFF]" />
                Checking server admin security status...
              </div>
            ) : (
              <>
                {error && (
                  <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-800 flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}
                {info && (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-medium text-emerald-800 flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{info}</span>
                  </div>
                )}

                {status?.ownerEmailHint && mode === 'login' && (
                  <div className="text-[11px] font-medium text-[#52658A] bg-[#F4F8FF] border border-[#DCEAFE] rounded-lg px-3 py-2">
                    Authorized owner account: <strong className="font-mono text-[#0B1E4B]">{status.ownerEmailHint}</strong>
                    {status.envManaged && (
                      <span className="ml-2 text-emerald-700 font-bold">(Env-managed)</span>
                    )}
                  </div>
                )}

                {mode === 'login' && (
                  <form onSubmit={handleLogin} className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-bold text-[#0B1E4B] mb-1">Owner Email</label>
                      <div className="relative">
                        <Mail className="h-4 w-4 text-[#7284A6] absolute left-3 top-3" />
                        <input
                          type="email"
                          required
                          autoComplete="username"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="Owner email address"
                          className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#C6DAF9] text-sm focus:border-[#0B5CFF] focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#0B1E4B] mb-1">Owner Password</label>
                      <div className="relative">
                        <KeyRound className="h-4 w-4 text-[#7284A6] absolute left-3 top-3" />
                        <input
                          type="password"
                          required
                          autoComplete="current-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••••••"
                          className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#C6DAF9] text-sm focus:border-[#0B5CFF] focus:outline-none"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full klik-btn-primary py-3 rounded-xl text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
                      Sign In to Admin Panel
                    </button>

                    <div className="flex items-center gap-3 text-[11px] text-[#7284A6] pt-1">
                      <div className="h-px flex-1 bg-[#E6EFFC]" />
                      <span>or owner SSO</span>
                      <div className="h-px flex-1 bg-[#E6EFFC]" />
                    </div>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleEnterWithOwnerGoogle}
                      className="w-full py-2.5 px-4 rounded-xl border border-[#C6DAF9] bg-white hover:bg-[#F4F8FF] text-[#0B1E4B] font-bold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      <span className="h-4 w-4 rounded-full bg-[#4285F4] text-white text-[10px] font-extrabold flex items-center justify-center">
                        G
                      </span>
                      Continue with Authorized Owner Google
                    </button>

                    <div className="flex items-center justify-between pt-2 border-t border-[#E6EFFC] text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setMode('recover');
                          setError('');
                          setInfo('');
                        }}
                        className="inline-flex items-center gap-1 font-semibold text-[#0B5CFF] hover:underline cursor-pointer"
                      >
                        <LifeBuoy className="h-3.5 w-3.5" />
                        Recover Owner Access
                      </button>
                      <span className="text-[10.5px] text-[#7284A6]">5 attempts / 15 min lock</span>
                    </div>
                  </form>
                )}

                {mode === 'setup' && (
                  <form onSubmit={handleSetup} className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-bold text-[#0B1E4B] mb-1">Owner Email</label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={status?.ownerEmailHint || 'owner@yourdomain.com'}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#C6DAF9] text-sm focus:border-[#0B5CFF] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#0B1E4B] mb-1">Strong Admin Password (10+ chars)</label>
                      <input
                        type="password"
                        required
                        minLength={10}
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Mix upper, lower, number, symbol"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#C6DAF9] text-sm focus:border-[#0B5CFF] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#0B1E4B] mb-1">Confirm Password</label>
                      <input
                        type="password"
                        required
                        minLength={10}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Repeat password"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#C6DAF9] text-sm focus:border-[#0B5CFF] focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full klik-btn-primary py-3 rounded-xl text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                      Set Owner Password &amp; Enter Admin
                    </button>
                    <p className="text-[11px] text-[#52658A] text-center">
                      Stored as a salted scrypt hash on the server. Set <code className="font-mono">ADMIN_OWNER_PASSWORD</code> in deployment env vars to override at any time.
                    </p>
                  </form>
                )}

                {mode === 'recover' && (
                  <form onSubmit={handleRecoverWithCode} className="space-y-3.5">
                    {status?.envManaged && (
                      <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11.5px] text-amber-900">
                        This instance is configured via <code className="font-mono font-bold">ADMIN_OWNER_PASSWORD</code>. Update that variable in your hosting dashboard to rotate the password.
                      </div>
                    )}
                    <div>
                      <label className="block text-xs font-bold text-[#0B1E4B] mb-1">Owner Email</label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Authorized owner email"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#C6DAF9] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#0B1E4B] mb-1">New Password (10+ chars)</label>
                      <input
                        type="password"
                        required
                        minLength={10}
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Strong new password"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#C6DAF9] text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#0B1E4B] mb-1">
                        Server Recovery Code {status?.recoveryCodeConfigured ? '(Configured)' : '(Not set in env)'}
                      </label>
                      <input
                        type="password"
                        value={recoveryCode}
                        onChange={(e) => setRecoveryCode(e.target.value)}
                        placeholder="ADMIN_RECOVERY_CODE"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#C6DAF9] text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={busy || !recoveryCode.trim()}
                      className="w-full klik-btn-primary py-2.5 rounded-xl text-white font-bold text-xs cursor-pointer disabled:opacity-50"
                    >
                      Reset with Recovery Code
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleRecoverWithGoogle}
                      className="w-full py-2.5 px-4 rounded-xl border border-[#0B5CFF] text-[#0B5CFF] bg-white hover:bg-[#EAF3FF] font-bold text-xs cursor-pointer disabled:opacity-50"
                    >
                      Or Verify via Authorized Owner Google Account
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('login');
                        setError('');
                      }}
                      className="w-full text-center text-xs font-semibold text-[#52658A] hover:text-[#0B1E4B] cursor-pointer pt-1"
                    >
                      ← Back to Admin Login
                    </button>
                  </form>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
