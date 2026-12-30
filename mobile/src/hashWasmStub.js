// Hermes has no WebAssembly. Argon2id runs in the native module instead.
export function argon2id() {
  return Promise.reject(new Error('Native Argon2id is unavailable in this build.'));
}
