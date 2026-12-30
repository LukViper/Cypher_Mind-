import {
  base64ToBytes,
  bytesToBase64,
  decryptJson,
  encryptJson,
  parseBlob,
  randomBytes,
  serializeBlob,
  type LocalProfileRecord,
} from '@cypher-mind/shared';
import { File, Paths } from 'expo-file-system';
import * as SecureStore from 'expo-secure-store';

const DEVICE_KEY = 'cypher-mind.device-key';
const BIOMETRIC_KEY = 'cypher-mind.biometric-gate';
const STORE_OPTIONS = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

const profileFile = () => new File(Paths.document, 'cypher-mind-profile.json');
const previousFile = () => new File(Paths.document, 'cypher-mind-profile.prev.json');

async function readDeviceKey(): Promise<Uint8Array | null> {
  const existing = await SecureStore.getItemAsync(DEVICE_KEY, STORE_OPTIONS);
  return existing ? base64ToBytes(existing) : null;
}

async function ensureDeviceKey(): Promise<Uint8Array> {
  const existing = await readDeviceKey();
  if (existing) {
    return existing;
  }
  const created = randomBytes(32);
  await SecureStore.setItemAsync(DEVICE_KEY, bytesToBase64(created), STORE_OPTIONS);
  return created;
}

async function readWrapped(file: File, key: Uint8Array): Promise<LocalProfileRecord> {
  return decryptJson<LocalProfileRecord>(key, parseBlob(await file.text()));
}

export async function loadMobileProfile(): Promise<LocalProfileRecord | null> {
  const candidates = [profileFile(), previousFile()].filter((file) => file.exists);
  if (candidates.length === 0) {
    return null;
  }
  const key = await readDeviceKey();
  if (!key) {
    throw new Error('The device key for this vault is missing.');
  }
  for (const file of candidates) {
    try {
      return await readWrapped(file, key);
    } catch {
      // Fall through to the previous copy left by an interrupted write.
    }
  }
  throw new Error('The vault stored on this device could not be read.');
}

let writeQueue: Promise<void> = Promise.resolve();

export function saveMobileProfile(profile: LocalProfileRecord): Promise<void> {
  const write = writeQueue.then(async () => {
    const key = await ensureDeviceKey();
    const wrapped = serializeBlob(await encryptJson(key, profile));
    const current = profileFile();
    const previous = previousFile();
    // Keep the last good copy until the new one is fully written.
    if (current.exists) {
      const existing = await current.text();
      try {
        parseBlob(existing);
        await previous.write(existing);
      } catch {
        // The current file is damaged, so leave the older copy in place.
      }
    }
    await current.write(wrapped);
    if (previous.exists) {
      previous.delete();
    }
  });
  writeQueue = write.catch(() => undefined);
  return write;
}

export async function clearMobileProfile(): Promise<void> {
  for (const file of [profileFile(), previousFile()]) {
    if (file.exists) {
      file.delete();
    }
  }
  await SecureStore.deleteItemAsync(DEVICE_KEY, STORE_OPTIONS);
  await SecureStore.deleteItemAsync(BIOMETRIC_KEY, STORE_OPTIONS);
}

export async function loadBiometricGate(): Promise<boolean> {
  return (await SecureStore.getItemAsync(BIOMETRIC_KEY, STORE_OPTIONS)) === '1';
}

export async function saveBiometricGate(enabled: boolean): Promise<void> {
  await SecureStore.setItemAsync(BIOMETRIC_KEY, enabled ? '1' : '0', STORE_OPTIONS);
}
