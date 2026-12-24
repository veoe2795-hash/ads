import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type ProviderId = 'meta' | 'google_ads' | 'youtube_ads' | 'razorpay' | 'email' | 'otp' | 'whatsapp';

export interface EncryptedBlob {
  iv: string;
  tag: string;
  data: string;
}

export interface StoredProviderRecord {
  provider: ProviderId;
  /** Non-secret public/config metadata safe to show as editable defaults in Admin Panel */
  publicFields: Record<string, string | number | boolean>;
  /** AES-256-GCM encrypted secret fields — NEVER sent back to the frontend */
  encryptedSecrets: Record<string, EncryptedBlob>;
  /** Masked preview snippets (e.g. "rzp_••••9a2b") for Admin UI confirmation */
  secretMasks: Record<string, string>;
  /** Last verified status from a real backend connection test */
  lastTestStatus: 'not_connected' | 'pending_authorization' | 'connected' | 'api_error';
  lastTestMessage: string;
  lastCheckedAt: string | null;
  updatedAt: string;
  updatedBy: string;
}

interface VaultFile {
  version: number;
  providers: Partial<Record<ProviderId, StoredProviderRecord>>;
  processedPaymentIds: string[];
  orderIdempotency?: Record<string, { razorpayOrderId: string; amountPaise: number; currency: string; keyId: string; createdAt: number }>;
}

const VAULT_DIR = path.resolve(process.cwd(), 'server', 'data');
const VAULT_PATH = path.resolve(VAULT_DIR, 'integrations.vault.json');

// Use CREDENTIALS_ENCRYPTION_KEY from env, or fall back to an in-memory random 32-byte key
let ephemeralFallbackKey: Buffer | null = null;

function getMasterKey(): { key: Buffer; persistent: boolean } {
  const raw = process.env.CREDENTIALS_ENCRYPTION_KEY?.trim();
  if (raw && raw.length >= 16) {
    return {
      key: crypto.createHash('sha256').update(raw).digest(),
      persistent: true,
    };
  }
  if (!ephemeralFallbackKey) {
    ephemeralFallbackKey = crypto.randomBytes(32);
  }
  return { key: ephemeralFallbackKey, persistent: false };
}

export function isEncryptionKeyPersistent(): boolean {
  return getMasterKey().persistent;
}

export function encryptSecret(plain: string): EncryptedBlob {
  const { key } = getMasterKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    data: encrypted.toString('base64'),
  };
}

export function decryptSecret(blob?: EncryptedBlob | null): string | null {
  if (!blob || !blob.iv || !blob.tag || !blob.data) return null;
  try {
    const { key } = getMasterKey();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(blob.iv, 'base64'));
    decipher.setAuthTag(Buffer.from(blob.tag, 'base64'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(blob.data, 'base64')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    return null;
  }
}

export function maskSecret(plain: string): string {
  const trimmed = plain.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 6) return '••••••';
  return `${trimmed.slice(0, 3)}••••••${trimmed.slice(-4)}`;
}

// In-memory cache invalidated on every write
let cachedVault: VaultFile | null = null;

function readVault(): VaultFile {
  if (cachedVault) return cachedVault;
  try {
    if (fs.existsSync(VAULT_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(VAULT_PATH, 'utf8')) as VaultFile;
      cachedVault = {
        version: 1,
        providers: parsed.providers || {},
        processedPaymentIds: Array.isArray(parsed.processedPaymentIds) ? parsed.processedPaymentIds : [],
        orderIdempotency: parsed.orderIdempotency || {},
      };
      return cachedVault;
    }
  } catch {
    // Fall back safely if file is unreadable or newly created
  }
  cachedVault = { version: 1, providers: {}, processedPaymentIds: [] };
  return cachedVault;
}

function writeVault(next: VaultFile): void {
  fs.mkdirSync(VAULT_DIR, { recursive: true });
  const tmpPath = `${VAULT_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2), { mode: 0o600 });
  fs.renameSync(tmpPath, VAULT_PATH);
  cachedVault = next;
}

export function getProviderRecord(provider: ProviderId): StoredProviderRecord | null {
  return readVault().providers[provider] || null;
}

export function saveProviderConfig(
  provider: ProviderId,
  publicFields: Record<string, string | number | boolean>,
  incomingSecrets: Record<string, string>,
  actorEmail: string,
  meta?: {
    lastTestStatus?: StoredProviderRecord['lastTestStatus'];
    lastTestMessage?: string;
    lastCheckedAt?: string | null;
  },
): StoredProviderRecord {
  const vault = readVault();
  const existing = vault.providers[provider];

  const encryptedSecrets: Record<string, EncryptedBlob> = { ...(existing?.encryptedSecrets || {}) };
  const secretMasks: Record<string, string> = { ...(existing?.secretMasks || {}) };

  for (const [key, rawVal] of Object.entries(incomingSecrets)) {
    const val = typeof rawVal === 'string' ? rawVal.trim() : '';
    if (!val) continue; // Keep existing secret if left blank during edit
    encryptedSecrets[key] = encryptSecret(val);
    secretMasks[key] = maskSecret(val);
  }

  const record: StoredProviderRecord = {
    provider,
    publicFields: { ...(existing?.publicFields || {}), ...publicFields },
    encryptedSecrets,
    secretMasks,
    lastTestStatus: meta?.lastTestStatus ?? existing?.lastTestStatus ?? 'not_connected',
    lastTestMessage: meta?.lastTestMessage ?? existing?.lastTestMessage ?? 'Configuration saved. Run Test Connection to verify.',
    lastCheckedAt: meta?.lastCheckedAt ?? existing?.lastCheckedAt ?? null,
    updatedAt: new Date().toISOString(),
    updatedBy: actorEmail,
  };

  writeVault({
    ...vault,
    providers: { ...vault.providers, [provider]: record },
  });
  return record;
}

export function updateProviderTestResult(
  provider: ProviderId,
  status: StoredProviderRecord['lastTestStatus'],
  message: string,
  actorEmail: string,
): void {
  const vault = readVault();
  const existing = vault.providers[provider];
  if (!existing) {
    writeVault({
      ...vault,
      providers: {
        ...vault.providers,
        [provider]: {
          provider,
          publicFields: {},
          encryptedSecrets: {},
          secretMasks: {},
          lastTestStatus: status,
          lastTestMessage: message,
          lastCheckedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          updatedBy: actorEmail,
        },
      },
    });
    return;
  }
  writeVault({
    ...vault,
    providers: {
      ...vault.providers,
      [provider]: {
        ...existing,
        lastTestStatus: status,
        lastTestMessage: message,
        lastCheckedAt: new Date().toISOString(),
      },
    },
  });
}

export function disconnectProvider(provider: ProviderId): void {
  const vault = readVault();
  const nextProviders = { ...vault.providers };
  delete nextProviders[provider];
  writeVault({ ...vault, providers: nextProviders });
}

/** Retrieve decrypted secret with env-var fallback (server-side ONLY — never send to client). */
export function resolveSecret(provider: ProviderId, secretField: string, envVarName: string): string {
  const rec = getProviderRecord(provider);
  const decrypted = decryptSecret(rec?.encryptedSecrets?.[secretField]);
  if (decrypted) return decrypted;
  return (process.env[envVarName] || '').trim();
}

/** Retrieve public/non-secret field with env-var fallback. */
export function resolvePublicField(
  provider: ProviderId,
  field: string,
  envVarName: string,
  fallback = '',
): string {
  const rec = getProviderRecord(provider);
  const val = rec?.publicFields?.[field];
  if (val !== undefined && val !== null && String(val).trim() !== '') {
    return String(val).trim();
  }
  return (process.env[envVarName] || fallback).trim();
}

/** Safe idempotency tracking for Razorpay webhooks & payment captures */
export function hasProcessedPayment(paymentId: string): boolean {
  return readVault().processedPaymentIds.includes(paymentId);
}

export function markPaymentProcessed(paymentId: string): void {
  const vault = readVault();
  if (vault.processedPaymentIds.includes(paymentId)) return;
  const nextIds = [...vault.processedPaymentIds.slice(-999), paymentId];
  writeVault({ ...vault, processedPaymentIds: nextIds });
}

export function getIdempotentOrder(key: string) {
  const map = readVault().orderIdempotency || {};
  const hit = map[key];
  if (!hit) return null;
  if (Date.now() - hit.createdAt > 24 * 60 * 60 * 1000) return null;
  return hit;
}

export function saveIdempotentOrder(
  key: string,
  entry: { razorpayOrderId: string; amountPaise: number; currency: string; keyId: string },
): void {
  const vault = readVault();
  const prev = { ...(vault.orderIdempotency || {}) };
  prev[key] = { ...entry, createdAt: Date.now() };
  const keys = Object.keys(prev);
  if (keys.length > 500) {
    keys.slice(0, keys.length - 500).forEach((k) => delete prev[k]);
  }
  writeVault({ ...vault, orderIdempotency: prev });
}

/** SSRF protection for user-configured outbound endpoints */
export function isSafePublicUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host === '::1' ||
      host === '0.0.0.0' ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function sanitizeHostForSocket(rawHost: string): string | null {
  const host = rawHost.trim().toLowerCase();
  if (!host || host.length > 200) return null;
  if (!/^[a-z0-9.-]+$/.test(host)) return null;
  if (
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
  ) {
    return null;
  }
  return host;
}
