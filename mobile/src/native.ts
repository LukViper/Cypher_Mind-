import { requireOptionalNativeModule } from 'expo';

interface CypherNativeModule {
  argon2id(password: string, salt: string, params: number[]): Promise<string>;
  aesGcmEncrypt(key: string, iv: string, data: string): Promise<string>;
  aesGcmDecrypt(key: string, iv: string, data: string): Promise<string>;
  copySecret(value: string, clearAfterMs: number): Promise<void>;
  saveTextFile(name: string, content: string): Promise<string | null>;
  openTextFile(): Promise<string | null>;
}

export const CypherNative = requireOptionalNativeModule<CypherNativeModule>('CypherNative');

export function requireNative(): CypherNativeModule {
  if (!CypherNative) {
    throw new Error('This build is missing the native security module. Install the Cypher-Mind APK.');
  }
  return CypherNative;
}

export const CLIPBOARD_CLEAR_SECONDS = 30;

export async function copySecret(value: string): Promise<void> {
  await requireNative().copySecret(value, CLIPBOARD_CLEAR_SECONDS * 1000);
}
