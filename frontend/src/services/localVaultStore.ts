import type { VaultEntryRecord, VaultHeader } from '../types';
import { idbDelete, idbGet } from './idb';

const LEGACY_VAULT_KEY = 'vault';

export interface LocalVaultRecord {
  header: VaultHeader;
  entries: VaultEntryRecord[];
}

export async function loadLegacyVault(): Promise<LocalVaultRecord | null> {
  return idbGet<LocalVaultRecord>(LEGACY_VAULT_KEY);
}

export async function clearLegacyVault(): Promise<void> {
  await idbDelete(LEGACY_VAULT_KEY);
}
