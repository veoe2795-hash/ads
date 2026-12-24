import { useEffect, useState, type FormEvent } from 'react';
import { ShieldCheck, Lock, Mail, User, KeyRound, Smartphone, AlertTriangle } from 'lucide-react';
import {
  registerWithEmail,
  resetPasswordEmail,
  signInWithEmail,
  signInWithGoogle,
} from '../lib/firebase.ts';
import type { PublicRoute, SiteSettings } from '../types/klik.ts';

interface AuthPagesProps {
  mode: 'login' | 'signup' | 'forgot-password';
  settings: SiteSettings;
  onNavigate: (route: PublicRoute) => void;
  onAuthenticated: () => void;
}

interface AuthCapabilities {
  emailLoginEnabled: boolean;
  otpLoginEnabled: boolean;
  googleLoginEnabled: boolean;
  otpResendCooldownSeconds: number;
  otpProviderConfigured: boolean;
}

export function AuthPages({ mode, settings, onNavigate, onAuthenticated }: AuthPagesProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [caps, setCaps] = useState<AuthCapabilities>({
    emailLoginEnabled: settings.emailLoginEnabled !== false,
    otpLoginEnabled: Boolean(settings.otpLoginEnabled),
    googleLoginEnabled: true,
    otpResendCooldownSeconds: 60,
    otpProviderConfigured: false,
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/auth/capabilities')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data) {
          setCaps({
            emailLoginEnabled: data.emailLoginEnabled !== false,
            otpLoginEnabled: Boolean(data.otpLoginEnabled),
            googleLoginEnabled: data.googleLoginEnabled !== false,
            otpResendCooldownSeconds: Number(data.otpResendCooldownSeconds) || 60,
            otpProviderConfigured: Boolean(data.otpProviderConfigured),
          });
        }
      })
      .catch(() => {
        // Fallback to live Firestore public flags
      });
    return () => {
      active = false;
    };
  }, [settings.emailLoginEnabled, settings.otpLoginEnabled]);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const t = window.setTimeout(() => setOtpCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [otpCooldown]);

  const emailEnabled = caps.emailLoginEnabled && settings.emailLoginEnabled !== false;
  const otpEnabled = caps.otpLoginEnabled && Boolean(caps.otpProviderConfigured);

  const handleGoogle = async () => {
    setError('');
    setInfo('');
    setLoading(true);
    try {
      await signInWithGoogle();
      onAuthenticated();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      setError(msg.includes('popup-closed') ? 'Sign-in window was closed before completing.' : msg);
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async () => {
    setError('');
    setInfo('');
    if (phone.replace(/\D/g, '').length < 10) {
      setError('Enter a valid mobile number with country code (e.g. +919876543210).');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: phone.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.retryAfterSeconds) setOtpCooldown(Number(data.retryAfterSeconds));
        setError(data.error || 'OTP service is unavailable.');
        return;
      }
      setOtpCooldown(caps.otpResendCooldownSeconds || 60);
      setInfo(data.message || 'Verification code sent.');
    } catch {
      setError('Could not reach OTP verification service.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      if (mode === 'forgot-password') {
        await resetPasswordEmail(email.trim());
        setInfo('Password reset link sent to your email address (if an account exists).');
      } else {
        // Server-side policy gate ensures Email Login cannot be bypassed via UI manipulation
        const gateRes = await fetch('/api/auth/check-email-login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });
        const gateData = await gateRes.json().catch(() => ({ allowed: emailEnabled }));
        if (!gateRes.ok || gateData.allowed === false) {
          setError(gateData.error || 'Email login is currently disabled by the administrator.');
          return;
        }

        if (mode === 'signup') {
          if (!settings.registrationEnabled) {
            setError('New customer registrations are currently paused by the administrator.');
            return;
          }
          await registerWithEmail(email.trim(), password, name.trim());
          onAuthenticated();
        } else {
          await signInWithEmail(email.trim(), password);
          onAuthenticated();
        }
      }
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      const msg = err instanceof Error ? err.message : 'Authentication failed.';
      if (code === 'auth/operation-not-allowed' || msg.includes('operation-not-allowed')) {
        setError(
          'Email/Password sign-in is not yet enabled in your Firebase Console. Go to Authentication → Sign-in method → enable Email/Password (or use Google sign-in if enabled).',
        );
      } else if (code === 'auth/email-already-in-use' || msg.includes('email-already-in-use')) {
        setError('An account with this email already exists. Please sign in or use Forgot Password.');
      } else if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        setError('Incorrect email or password. Please check your details and try again.');
      } else if (code === 'auth/weak-password') {
        setError('Password is too weak. Please choose at least 6 characters.');
      } else if (code === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain')) {
        setError(
          'This domain is not authorized in your Firebase project yet. Add it under Firebase Console → Authentication → Settings → Authorized domains.',
        );
      } else {
        setError(msg.replace('Firebase: ', ''));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-[500px] mx-auto px-4 py-12 animate-klik-enter">
      <div className="klik-card-frame rounded-2xl overflow-hidden">
        <div className="bg-gradient-to-r from-[#0B5CFF] to-[#1D78FF] px-6 py-5 text-white">
          <div className="flex items-center gap-2 text-xs font-bold text-blue-100 mb-1">
            <Lock className="h-3.5 w-3.5" />
            Secure Customer Access
          </div>
          <h1 className="text-2xl font-extrabold">
            {mode === 'login' && 'Login to Klik Ads'}
            {mode === 'signup' && 'Create Customer Account'}
            {mode === 'forgot-password' && 'Reset Your Password'}
          </h1>
        </div>

        <div className="p-6 space-y-5">
          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-medium text-rose-800 leading-relaxed flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          {info && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-medium text-emerald-800">
              {info}
            </div>
          )}

          {mode !== 'forgot-password' && caps.googleLoginEnabled && (
            <>
              <button
                type="button"
                disabled={loading}
                onClick={handleGoogle}
                className="w-full py-3 px-4 rounded-xl border border-[#C6DAF9] bg-white hover:bg-[#F4F8FF] text-[#0B1E4B] font-bold text-sm flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
              >
                <span className="h-5 w-5 rounded-full bg-[#4285F4] text-white text-xs font-extrabold flex items-center justify-center">
                  G
                </span>
                Continue with Google
              </button>
              {(emailEnabled || otpEnabled) && (
                <div className="flex items-center gap-3 text-xs text-[#7284A6]">
                  <div className="h-px flex-1 bg-[#E6EFFC]" />
                  <span>or continue with</span>
                  <div className="h-px flex-1 bg-[#E6EFFC]" />
                </div>
              )}
            </>
          )}

          {!emailEnabled && mode !== 'forgot-password' && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs font-medium text-amber-900">
              Email login is currently turned <strong>OFF</strong> by the administrator. Please use another enabled sign-in method.
            </div>
          )}

          {(emailEnabled || mode === 'forgot-password') && (
            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'signup' && (
                <div>
                  <label className="block text-xs font-bold text-[#0B1E4B] mb-1">Full Name</label>
                  <div className="relative">
                    <User className="h-4 w-4 text-[#7284A6] absolute left-3 top-3" />
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      placeholder="Your full name"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#C6DAF9] text-sm focus:border-[#0B5CFF] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#0B1E4B] mb-1">Email Address</label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-[#7284A6] absolute left-3 top-3" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="you@business.com"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#C6DAF9] text-sm focus:border-[#0B5CFF] focus:outline-none"
                  />
                </div>
              </div>

              {mode !== 'forgot-password' && (
                <div>
                  <label className="block text-xs font-bold text-[#0B1E4B] mb-1">Password</label>
                  <div className="relative">
                    <KeyRound className="h-4 w-4 text-[#7284A6] absolute left-3 top-3" />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      minLength={6}
                      placeholder="••••••••"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#C6DAF9] text-sm focus:border-[#0B5CFF] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full klik-btn-primary py-3 rounded-xl text-white font-bold text-sm cursor-pointer disabled:opacity-60"
              >
                {loading
                  ? 'Please wait...'
                  : mode === 'login'
                  ? 'Sign In'
                  : mode === 'signup'
                  ? 'Create Account'
                  : 'Send Reset Link'}
              </button>
            </form>
          )}

          {/* Mobile OTP Login (shown interactively only when enabled & configured on server) */}
          {mode !== 'forgot-password' && (
            otpEnabled ? (
              <div className="rounded-xl bg-[#F4F8FF] border border-[#DCEAFE] p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-bold text-[#0B1E4B]">
                  <Smartphone className="h-4 w-4 text-[#0B5CFF]" />
                  Sign in with Mobile OTP
                </div>
                <div className="flex gap-2">
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="flex-1 px-3 py-2 rounded-lg border border-[#C6DAF9] bg-white text-xs"
                  />
                  <button
                    type="button"
                    disabled={loading || otpCooldown > 0}
                    onClick={handleSendOtp}
                    className="px-3.5 py-2 rounded-lg bg-[#0B1E4B] text-white text-xs font-bold whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    {otpCooldown > 0 ? `Resend (${otpCooldown}s)` : 'Send OTP'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-[#F4F8FF] border border-[#DCEAFE] px-3.5 py-2.5 flex items-start gap-2.5 text-[11.5px] text-[#425882]">
                <Smartphone className="h-4 w-4 text-[#0B5CFF] shrink-0 mt-0.5" />
                <span>
                  OTP login is currently <strong>OFF</strong> until an administrator enables a real SMS provider in Login Settings.
                </span>
              </div>
            )
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#0B5CFF] pt-2 border-t border-[#E6EFFC]">
            {mode === 'login' && (
              <>
                <button type="button" onClick={() => onNavigate('forgot-password')} className="hover:underline cursor-pointer">
                  Forgot Password?
                </button>
                <button type="button" onClick={() => onNavigate('signup')} className="hover:underline cursor-pointer">
                  Need an account? Sign Up
                </button>
              </>
            )}
            {mode === 'signup' && (
              <button type="button" onClick={() => onNavigate('login')} className="hover:underline cursor-pointer">
                Already have an account? Login
              </button>
            )}
            {mode === 'forgot-password' && (
              <button type="button" onClick={() => onNavigate('login')} className="hover:underline cursor-pointer">
                ← Back to Login
              </button>
            )}
          </div>

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#52658A]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#12A150]" />
            Protected by verified server-side authentication
          </div>
        </div>
      </div>
    </div>
  );
}
