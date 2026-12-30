import { decryptJson, encryptJson, parseBlob, serializeBlob } from './aead';
import { base64ToBytes, bytesToBase64 } from './encoding';
import { assertSafeArgon2Params, DEFAULT_ARGON2_PARAMS, deriveArgon2id, type Argon2Params } from './kdf';
import { randomBytes } from './random';
import { validateUsername } from './validation';
import { wipeBytes } from './vaultEngine';
import type { LocalProfileRecord } from './auth';

export const BACKUP_FORMAT = 'cypher-mind-backup-v1';

export interface EncryptedBackupFile {
  format: typeof BACKUP_FORMAT;
  createdAt: string;
  kdf: Argon2Params;
  salt: string;
  payload: string;
}

export function looksLikePlaintextSecret(value: string): boolean {
  return /"password"\s*:|"secretPhrase"\s*:|"masterPassword"\s*:/.test(value);
}

export async function createEncryptedBackup(
  profile: LocalProfileRecord,
  backupPassphrase: string,
): Promise<EncryptedBackupFile> {
  if (backupPassphrase.length < 8) {
    throw new Error('Backup passphrase must be at least 8 characters.');
  }
  const salt = randomBytes(16);
  const key = await deriveArgon2id(backupPassphrase, salt, DEFAULT_ARGON2_PARAMS);
  try {
    const payload = serializeBlob(await encryptJson(key, profile));
    return {
      format: BACKUP_FORMAT,
      createdAt: new Date().toISOString(),
      kdf: DEFAULT_ARGON2_PARAMS,
      salt: bytesToBase64(salt),
      payload,
    };
  } finally {
    wipeBytes(key);
  }
}

function validateRestoredProfile(profile: LocalProfileRecord): LocalProfileRecord {
  const fields = [profile?.username, profile?.authSalt, profile?.authVerifier, profile?.catalogSalt, profile?.encryptedCatalog];
  if (fields.some((field) => typeof field !== 'string' || !field) || validateUsername(profile.username)) {
    throw new Error('Invalid backup contents');
  }
  assertSafeArgon2Params(profile.kdf);
  parseBlob(profile.encryptedCatalog);
  return {
    username: profile.username,
    authSalt: profile.authSalt,
    authVerifier: profile.authVerifier,
    catalogSalt: profile.catalogSalt,
    encryptedCatalog: profile.encryptedCatalog,
    kdf: profile.kdf,
    failedAttempts: 0,
    lockedUntil: null,
    createdAt: typeof profile.createdAt === 'string' ? profile.createdAt : new Date().toISOString(),
  };
}

export async function restoreEncryptedBackup(
  backup: EncryptedBackupFile,
  backupPassphrase: string,
): Promise<LocalProfileRecord> {
  if (backup.format !== BACKUP_FORMAT) {
    throw new Error('Unsupported backup format');
  }
  const key = await deriveArgon2id(backupPassphrase, base64ToBytes(backup.salt), backup.kdf);
  try {
    return validateRestoredProfile(await decryptJson<LocalProfileRecord>(key, parseBlob(backup.payload)));
  } catch {
    throw new Error('Unable to open the backup');
  } finally {
    wipeBytes(key);
  }
}

export function serializeBackup(backup: EncryptedBackupFile): string {
  return JSON.stringify(backup);
}

export function parseBackup(value: string): EncryptedBackupFile {
  let parsed: EncryptedBackupFile;
  try {
    parsed = JSON.parse(value) as EncryptedBackupFile;
  } catch {
    throw new Error('Invalid backup file');
  }
  if (parsed?.format !== BACKUP_FORMAT || typeof parsed.salt !== 'string' || typeof parsed.payload !== 'string') {
    throw new Error('Invalid backup file');
  }
  assertSafeArgon2Params(parsed.kdf);
  return parsed;
}
