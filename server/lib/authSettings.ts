import fs from 'node:fs';
import path from 'node:path';

export interface LoginPolicyConfig {
  emailLoginEnabled: boolean;
  otpLoginEnabled: boolean;
  googleLoginEnabled: boolean;
  otpResendCooldownSeconds: number;
  updatedAt: string;
  updatedBy: string;
}

const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const POLICY_FILE = path.resolve(DATA_DIR, 'login.policy.json');

const DEFAULT_POLICY: LoginPolicyConfig = {
  emailLoginEnabled: true,
  otpLoginEnabled: false,
  googleLoginEnabled: true,
  otpResendCooldownSeconds: 60,
  updatedAt: '',
  updatedBy: 'system',
};

let cachedPolicy: LoginPolicyConfig | null = null;
const otpCooldownMap = new Map<string, number>();

export function getLoginPolicy(): LoginPolicyConfig {
  if (cachedPolicy) return cachedPolicy;
  try {
    if (fs.existsSync(POLICY_FILE)) {
      const raw = JSON.parse(fs.readFileSync(POLICY_FILE, 'utf8')) as Partial<LoginPolicyConfig>;
      cachedPolicy = {
        emailLoginEnabled: raw.emailLoginEnabled !== undefined ? Boolean(raw.emailLoginEnabled) : true,
        otpLoginEnabled: Boolean(raw.otpLoginEnabled),
        googleLoginEnabled: raw.googleLoginEnabled !== undefined ? Boolean(raw.googleLoginEnabled) : true,
        otpResendCooldownSeconds: Math.min(300, Math.max(15, Number(raw.otpResendCooldownSeconds) || 60)),
        updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : '',
        updatedBy: typeof raw.updatedBy === 'string' ? raw.updatedBy : 'system',
      };
      return cachedPolicy;
    }
  } catch {
    // Fallback safely
  }
  cachedPolicy = { ...DEFAULT_POLICY };
  return cachedPolicy;
}

export function saveLoginPolicy(
  patch: Partial<Pick<LoginPolicyConfig, 'emailLoginEnabled' | 'otpLoginEnabled' | 'googleLoginEnabled' | 'otpResendCooldownSeconds'>>,
  actorEmail: string,
  otpProviderConfigured: boolean,
): { ok: true; policy: LoginPolicyConfig } | { ok: false; error: string } {
  const current = getLoginPolicy();
  const next: LoginPolicyConfig = {
    emailLoginEnabled: patch.emailLoginEnabled ?? current.emailLoginEnabled,
    otpLoginEnabled: patch.otpLoginEnabled ?? current.otpLoginEnabled,
    googleLoginEnabled: patch.googleLoginEnabled ?? current.googleLoginEnabled,
    otpResendCooldownSeconds: Math.min(300, Math.max(15, Number(patch.otpResendCooldownSeconds ?? current.otpResendCooldownSeconds) || 60)),
    updatedAt: new Date().toISOString(),
    updatedBy: actorEmail,
  };

  if (next.otpLoginEnabled && !otpProviderConfigured) {
    return {
      ok: false,
      error: 'Cannot enable OTP Login before configuring and testing a real SMS/OTP provider inside API Integrations.',
    };
  }

  if (!next.emailLoginEnabled && !next.otpLoginEnabled) {
    return {
      ok: false,
      error: 'Cannot disable both Email Login and OTP Login at the same time. At least one customer sign-in method must stay enabled.',
    };
  }

  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${POLICY_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(next, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, POLICY_FILE);
  cachedPolicy = next;
  return { ok: true, policy: next };
}

export function checkOtpCooldown(phone: string): number {
  const until = otpCooldownMap.get(phone) || 0;
  const rem = Math.ceil((until - Date.now()) / 1000);
  return rem > 0 ? rem : 0;
}

export function markOtpSent(phone: string, cooldownSeconds: number): void {
  otpCooldownMap.set(phone, Date.now() + cooldownSeconds * 1000);
}
