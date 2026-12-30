import { argon2id } from 'hash-wasm';
import { base64ToBytes, bytesToBase64 } from './encoding';
import { randomBytes } from './random';

export type Argon2Backend = (
  password: string,
  salt: Uint8Array,
  params: Argon2Params,
) => Promise<Uint8Array>;

let argon2Backend: Argon2Backend | null = null;

export function setArgon2Backend(backend: Argon2Backend | null): void {
  argon2Backend = backend;
}

export interface Argon2Params {
  memorySize: number;
  iterations: number;
  parallelism: number;
  hashLength: number;
}

export const DEFAULT_ARGON2_PARAMS: Argon2Params = {
  memorySize: 19_456,
  iterations: 2,
  parallelism: 1,
  hashLength: 32,
};

/** Rejects parameters from untrusted files that would weaken the KDF or exhaust memory. */
export function assertSafeArgon2Params(params: Argon2Params): void {
  const within = (value: unknown, min: number, max: number) =>
    typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
  if (
    !params ||
    !within(params.memorySize, 8_192, 262_144) ||
    !within(params.iterations, 1, 10) ||
    !within(params.parallelism, 1, 8) ||
    params.hashLength !== 32
  ) {
    throw new Error('Unsupported key derivation parameters');
  }
}

export async function deriveArgon2id(
  password: string,
  salt: Uint8Array,
  params: Argon2Params = DEFAULT_ARGON2_PARAMS,
): Promise<Uint8Array> {
  assertSafeArgon2Params(params);
  if (argon2Backend) {
    return argon2Backend(password, salt, params);
  }
  const hash = await argon2id({
    password,
    salt,
    parallelism: params.parallelism,
    iterations: params.iterations,
    memorySize: params.memorySize,
    hashLength: params.hashLength,
    outputType: 'binary',
  });
  return hash;
}

export async function createAuthVerifier(
  masterPassword: string,
  params: Argon2Params = DEFAULT_ARGON2_PARAMS,
): Promise<{ salt: string; verifier: string; params: Argon2Params }> {
  const salt = randomBytes(16);
  const hash = await deriveArgon2id(masterPassword, salt, params);
  return {
    salt: bytesToBase64(salt),
    verifier: bytesToBase64(hash),
    params,
  };
}

export async function verifyMasterPassword(
  masterPassword: string,
  salt: string,
  verifier: string,
  params: Argon2Params = DEFAULT_ARGON2_PARAMS,
): Promise<boolean> {
  const hash = await deriveArgon2id(masterPassword, base64ToBytes(salt), params);
  const expected = base64ToBytes(verifier);
  if (hash.length !== expected.length) {
    return false;
  }
  let diff = 0;
  for (let index = 0; index < hash.length; index += 1) {
    diff |= hash[index] ^ expected[index];
  }
  return diff === 0;
}
