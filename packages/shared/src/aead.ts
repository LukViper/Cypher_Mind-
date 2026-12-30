import { asBufferSource, base64ToBytes, bytesToBase64, utf8Decode, utf8Encode } from './encoding';
import { randomBytes } from './random';

export interface CipherBlob {
  iv: string;
  ciphertext: string;
}

/** Platform AES-256-GCM. Ciphertext includes the trailing 16-byte authentication tag. */
export interface AeadBackend {
  encrypt(key: Uint8Array, iv: Uint8Array, data: Uint8Array): Promise<Uint8Array>;
  decrypt(key: Uint8Array, iv: Uint8Array, data: Uint8Array): Promise<Uint8Array>;
}

let aeadBackend: AeadBackend | null = null;

export function setAeadBackend(backend: AeadBackend | null): void {
  aeadBackend = backend;
}

function assertKey(keyBytes: Uint8Array): void {
  if (keyBytes.length !== 32) {
    throw new Error('Invalid encryption key');
  }
  // An all-zero key means the session key was wiped while an operation was in flight.
  if (keyBytes.every((byte) => byte === 0)) {
    throw new Error('Vault is locked');
  }
}

async function importAesKey(raw: Uint8Array): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', asBufferSource(raw), 'AES-GCM', false, ['encrypt', 'decrypt']);
}

export async function encryptBytes(keyBytes: Uint8Array, data: Uint8Array): Promise<CipherBlob> {
  assertKey(keyBytes);
  const iv = randomBytes(12);
  let ciphertext: Uint8Array;
  if (aeadBackend) {
    ciphertext = await aeadBackend.encrypt(keyBytes, iv, data);
  } else {
    const key = await importAesKey(keyBytes);
    ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, asBufferSource(data)));
  }
  return {
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(ciphertext),
  };
}

export async function decryptBytes(keyBytes: Uint8Array, blob: CipherBlob): Promise<Uint8Array> {
  assertKey(keyBytes);
  const iv = base64ToBytes(blob.iv);
  const data = base64ToBytes(blob.ciphertext);
  if (iv.length !== 12) {
    throw new Error('Invalid cipher payload');
  }
  if (aeadBackend) {
    return aeadBackend.decrypt(keyBytes, iv, data);
  }
  const key = await importAesKey(keyBytes);
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: asBufferSource(iv) },
    key,
    asBufferSource(data),
  );
  return new Uint8Array(plaintext);
}

export async function encryptJson(keyBytes: Uint8Array, value: unknown): Promise<CipherBlob> {
  return encryptBytes(keyBytes, utf8Encode(JSON.stringify(value)));
}

export async function decryptJson<T>(keyBytes: Uint8Array, blob: CipherBlob): Promise<T> {
  const plaintext = await decryptBytes(keyBytes, blob);
  return JSON.parse(utf8Decode(plaintext)) as T;
}

export function serializeBlob(blob: CipherBlob): string {
  return JSON.stringify(blob);
}

export function parseBlob(payload: string): CipherBlob {
  const parsed = JSON.parse(payload) as CipherBlob;
  if (typeof parsed?.iv !== 'string' || typeof parsed?.ciphertext !== 'string' || !parsed.iv || !parsed.ciphertext) {
    throw new Error('Invalid cipher payload');
  }
  return parsed;
}
