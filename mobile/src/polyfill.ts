import {
  base64ToBytes,
  bytesToBase64,
  decryptBytes,
  deriveArgon2id,
  setAeadBackend,
  setArgon2Backend,
  utf8Decode,
  utf8Encode,
} from '@cypher-mind/shared';
import * as ExpoCrypto from 'expo-crypto';
import { CypherNative, requireNative } from './native';

const cryptoObject = (globalThis.crypto ?? {}) as Crypto;
Object.defineProperty(cryptoObject, 'getRandomValues', {
  configurable: true,
  value: <T extends Uint8Array>(array: T) => ExpoCrypto.getRandomValues(array),
});
Object.defineProperty(cryptoObject, 'randomUUID', {
  configurable: true,
  value: () => ExpoCrypto.randomUUID(),
});
if (!globalThis.crypto) {
  Object.defineProperty(globalThis, 'crypto', { configurable: true, value: cryptoObject });
}

if (CypherNative) {
  const native = CypherNative;
  setArgon2Backend(async (password, salt, params) =>
    base64ToBytes(
      await native.argon2id(bytesToBase64(utf8Encode(password)), bytesToBase64(salt), [
        params.memorySize,
        params.iterations,
        params.parallelism,
        params.hashLength,
      ]),
    ),
  );
  setAeadBackend({
    encrypt: async (key, iv, data) =>
      base64ToBytes(await native.aesGcmEncrypt(bytesToBase64(key), bytesToBase64(iv), bytesToBase64(data))),
    decrypt: async (key, iv, data) =>
      base64ToBytes(await native.aesGcmDecrypt(bytesToBase64(key), bytesToBase64(iv), bytesToBase64(data))),
  });
}

/** Confirms native Argon2id and AES-GCM match the web implementation before any vault is touched. */
export async function verifyCrypto(): Promise<void> {
  requireNative();
  const key = await deriveArgon2id('pässwörd-✓', new Uint8Array(16).fill(7), {
    memorySize: 8192,
    iterations: 2,
    parallelism: 1,
    hashLength: 32,
  });
  if (bytesToBase64(key) !== 'mCKNqNXOegkjlnEUU3A7haATX3rXZ8jqrSn8aQu1Y4c=') {
    throw new Error('Encryption self-test failed on this device.');
  }
  const plaintext = await decryptBytes(key, {
    iv: bytesToBase64(new Uint8Array(12).fill(3)),
    ciphertext: 'EMT3NVWZyUTmfNyIHTIbZAIq+N3+kOYbMSJI',
  });
  if (utf8Decode(plaintext) !== 'cypher-mind') {
    throw new Error('Encryption self-test failed on this device.');
  }
}
