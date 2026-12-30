import { decryptJson, encryptJson, parseBlob, serializeBlob, type CipherBlob } from './aead';
import { base64ToBytes, bytesToBase64 } from './encoding';
import { createAuthVerifier, DEFAULT_ARGON2_PARAMS, deriveArgon2id, verifyMasterPassword, type Argon2Params } from './kdf';
import { randomBytes } from './random';
import { normalizeUsername, validateMasterPassword, validateUsername } from './validation';

export interface LocalProfileRecord {
  username: string;
  authSalt: string;
  authVerifier: string;
  catalogSalt: string;
  encryptedCatalog: string;
  kdf: Argon2Params;
  failedAttempts: number;
  lockedUntil: number | null;
  createdAt: string;
}

export interface VaultCatalog {
  version: 1 | 2;
  vaults: Array<{
    vaultId: string;
    kdfSalt: string;
    wrappedVaultKey: string;
    kdf?: Argon2Params;
  }>;
  payloads?: Record<string, string>;
}

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 30_000;

export async function createLocalProfile(username: string, masterPassword: string): Promise<LocalProfileRecord> {
  const usernameError = validateUsername(username);
  if (usernameError) {
    throw new Error(usernameError);
  }
  const passwordError = validateMasterPassword(masterPassword);
  if (passwordError) {
    throw new Error(passwordError);
  }

  const auth = await createAuthVerifier(masterPassword);
  const catalogSalt = randomBytes(16);
  const catalogKey = await deriveArgon2id(masterPassword, catalogSalt, DEFAULT_ARGON2_PARAMS);
  const catalog: VaultCatalog = { version: 2, vaults: [], payloads: {} };
  const encryptedCatalog = serializeBlob(await encryptJson(catalogKey, catalog));
  return {
    username: normalizeUsername(username),
    authSalt: auth.salt,
    authVerifier: auth.verifier,
    catalogSalt: bytesToBase64(catalogSalt),
    encryptedCatalog,
    kdf: DEFAULT_ARGON2_PARAMS,
    failedAttempts: 0,
    lockedUntil: null,
    createdAt: new Date().toISOString(),
  };
}

export function isProfileLocked(profile: LocalProfileRecord, now = Date.now()): boolean {
  return Boolean(profile.lockedUntil && profile.lockedUntil > now);
}

export async function authenticateLocalProfile(
  profile: LocalProfileRecord,
  masterPassword: string,
  now = Date.now(),
): Promise<{ ok: true; catalogKey: Uint8Array; catalog: VaultCatalog; profile: LocalProfileRecord } | { ok: false; profile: LocalProfileRecord; reason: 'locked' | 'invalid' }> {
  if (isProfileLocked(profile, now)) {
    return { ok: false, profile, reason: 'locked' };
  }

  const valid = await verifyMasterPassword(masterPassword, profile.authSalt, profile.authVerifier, profile.kdf);
  if (!valid) {
    const failedAttempts = profile.failedAttempts + 1;
    const lockedUntil = failedAttempts >= MAX_FAILED_ATTEMPTS ? now + LOCKOUT_MS : null;
    return {
      ok: false,
      reason: lockedUntil ? 'locked' : 'invalid',
      profile: {
        ...profile,
        failedAttempts: lockedUntil ? 0 : failedAttempts,
        lockedUntil,
      },
    };
  }

  const catalogKey = await deriveArgon2id(masterPassword, base64ToBytes(profile.catalogSalt), profile.kdf);
  const catalog = await decryptJson<VaultCatalog>(catalogKey, parseBlob(profile.encryptedCatalog));
  return {
    ok: true,
    catalogKey,
    catalog,
    profile: {
      ...profile,
      failedAttempts: 0,
      lockedUntil: null,
    },
  };
}

export async function reencryptCatalog(
  masterPassword: string,
  profile: LocalProfileRecord,
  catalog: VaultCatalog,
): Promise<LocalProfileRecord> {
  const catalogKey = await deriveArgon2id(masterPassword, base64ToBytes(profile.catalogSalt), profile.kdf);
  return {
    ...profile,
    encryptedCatalog: serializeBlob(await encryptJson(catalogKey, catalog)),
  };
}

export type { CipherBlob };
