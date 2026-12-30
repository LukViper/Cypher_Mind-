import {
  DEFAULT_ARGON2_PARAMS,
  base64ToBytes,
  bytesToBase64,
  decryptBytes,
  deriveArgon2id,
  encryptBytes,
  generatePassphrase,
  generatePassword as generateSecurePassword,
  parseBlob,
  randomBytes,
  serializeBlob,
  type GeneratedSecret,
  type PassphraseOptions,
  type PasswordOptions,
} from '@cypher-mind/shared';
import type { VaultEntrySecret, VaultHeader } from '../types';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function asBufferSource(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  return bytes.buffer instanceof ArrayBuffer && bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength
    ? (bytes as Uint8Array<ArrayBuffer>)
    : new Uint8Array(bytes);
}

async function importAesKey(raw: Uint8Array): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', asBufferSource(raw), 'AES-GCM', true, ['encrypt', 'decrypt']);
}

export async function deriveWrappingKey(masterPassword: string, salt: Uint8Array): Promise<Uint8Array> {
  return deriveArgon2id(masterPassword, salt, DEFAULT_ARGON2_PARAMS);
}

export async function createVaultHeader(masterPassword: string): Promise<{
  header: VaultHeader;
  vaultKey: CryptoKey;
}> {
  const salt = randomBytes(16);
  const wrappingKey = await deriveWrappingKey(masterPassword, salt);
  const rawVaultKey = randomBytes(32);
  const wrapped = await encryptBytes(wrappingKey, rawVaultKey);
  const vaultKey = await importAesKey(rawVaultKey);
  return {
    header: {
      kdf_salt: bytesToBase64(salt),
      kdf_iterations: DEFAULT_ARGON2_PARAMS.iterations,
      kdf_memory: DEFAULT_ARGON2_PARAMS.memorySize,
      kdf_parallelism: DEFAULT_ARGON2_PARAMS.parallelism,
      kdf_version: 'argon2id',
      wrapped_vault_key: serializeBlob(wrapped),
      vault_initialized: true,
    },
    vaultKey,
  };
}

export async function unlockVaultKey(masterPassword: string, header: VaultHeader): Promise<CryptoKey> {
  if (header.kdf_version !== 'argon2id') {
    throw new Error('Unsupported vault KDF');
  }
  const wrappingKey = await deriveWrappingKey(masterPassword, base64ToBytes(header.kdf_salt));
  try {
    const rawVaultKey = await decryptBytes(wrappingKey, parseBlob(header.wrapped_vault_key));
    try {
      return await importAesKey(rawVaultKey);
    } finally {
      rawVaultKey.fill(0);
    }
  } finally {
    wrappingKey.fill(0);
  }
}

export async function rewrapVaultKey(vaultKey: CryptoKey, newMasterPassword: string): Promise<VaultHeader> {
  const exported = await crypto.subtle.exportKey('raw', vaultKey);
  const salt = randomBytes(16);
  const wrappingKey = await deriveWrappingKey(newMasterPassword, salt);
  const wrapped = await encryptBytes(wrappingKey, new Uint8Array(exported));
  return {
    kdf_salt: bytesToBase64(salt),
    kdf_iterations: DEFAULT_ARGON2_PARAMS.iterations,
    kdf_memory: DEFAULT_ARGON2_PARAMS.memorySize,
    kdf_parallelism: DEFAULT_ARGON2_PARAMS.parallelism,
    kdf_version: 'argon2id',
    wrapped_vault_key: serializeBlob(wrapped),
    vault_initialized: true,
  };
}

export async function encryptSecret(vaultKey: CryptoKey, secret: VaultEntrySecret): Promise<string> {
  const raw = await crypto.subtle.exportKey('raw', vaultKey);
  const blob = await encryptBytes(new Uint8Array(raw), encoder.encode(JSON.stringify(secret)));
  return serializeBlob(blob);
}

export async function decryptSecret(vaultKey: CryptoKey, payload: string): Promise<VaultEntrySecret> {
  const raw = await crypto.subtle.exportKey('raw', vaultKey);
  const plaintext = await decryptBytes(new Uint8Array(raw), parseBlob(payload));
  return JSON.parse(decoder.decode(plaintext)) as VaultEntrySecret;
}

export function generatePassword(options: PasswordOptions): GeneratedSecret {
  return generateSecurePassword(options);
}

export function generatePassphraseSecret(options: PassphraseOptions): GeneratedSecret {
  return generatePassphrase(options);
}

export const CryptoService = {
  createVaultHeader,
  unlockVaultKey,
  rewrapVaultKey,
  encryptSecret,
  decryptSecret,
  generatePassword,
  generatePassphrase: generatePassphraseSecret,
};
