import { decryptBytes, decryptJson, encryptBytes, encryptJson, parseBlob, serializeBlob } from './aead';
import { base64ToBytes, bytesToBase64 } from './encoding';
import { DEFAULT_ARGON2_PARAMS, deriveArgon2id, type Argon2Params } from './kdf';
import { randomBytes, randomId } from './random';
import { validateSecretPhrase } from './validation';

export interface VaultHeaderRecord {
  vaultId: string;
  kdfSalt: string;
  wrappedVaultKey: string;
  kdf: Argon2Params;
}

export interface VaultCustomField {
  label: string;
  value: string;
}

export interface VaultEntrySecret {
  title: string;
  username: string;
  password: string;
  url?: string;
  notes?: string;
  tags?: string[];
  customFields?: VaultCustomField[];
}

export interface VaultStoredEntry extends VaultEntrySecret {
  id: string;
  favourite: boolean;
  category?: string | null;
  created_at: string;
  updated_at: string;
  version: number;
  deleted_flag: boolean;
}

export interface VaultContents {
  entries: VaultStoredEntry[];
}

export interface MultiVaultCatalog {
  version: 2;
  vaults: VaultHeaderRecord[];
  payloads: Record<string, string>;
}

export interface UnlockedVault {
  vaultId: string;
  vaultKey: Uint8Array;
  contents: VaultContents;
}

export function emptyCatalog(): MultiVaultCatalog {
  return { version: 2, vaults: [], payloads: {} };
}

export function wipeBytes(bytes: Uint8Array | null | undefined): void {
  bytes?.fill(0);
}

export function assessCatalogMetadata(catalog: MultiVaultCatalog): {
  vaultCount: number;
  payloadSizes: Record<string, number>;
  hasGenuineFlag: boolean;
} {
  return {
    vaultCount: catalog.vaults.length,
    payloadSizes: Object.fromEntries(
      Object.entries(catalog.payloads).map(([vaultId, payload]) => [vaultId, payload.length]),
    ),
    hasGenuineFlag: JSON.stringify(catalog).includes('genuine') || JSON.stringify(catalog).includes('decoy'),
  };
}

async function wrapVaultKey(phrase: string, vaultKey: Uint8Array, kdf: Argon2Params = DEFAULT_ARGON2_PARAMS) {
  const salt = randomBytes(16);
  const wrappingKey = await deriveArgon2id(phrase, salt, kdf);
  try {
    const wrapped = await encryptBytes(wrappingKey, vaultKey);
    return {
      kdfSalt: bytesToBase64(salt),
      wrappedVaultKey: serializeBlob(wrapped),
      kdf,
    };
  } finally {
    wipeBytes(wrappingKey);
  }
}

async function unwrapVaultKey(phrase: string, header: VaultHeaderRecord): Promise<Uint8Array | null> {
  const wrappingKey = await deriveArgon2id(phrase, base64ToBytes(header.kdfSalt), header.kdf);
  try {
    return await decryptBytes(wrappingKey, parseBlob(header.wrappedVaultKey));
  } catch {
    return null;
  } finally {
    wipeBytes(wrappingKey);
  }
}

export async function phraseOpensAnyVault(catalog: MultiVaultCatalog, phrase: string): Promise<boolean> {
  let opened = false;
  for (const header of catalog.vaults) {
    const vaultKey = await unwrapVaultKey(phrase, header);
    if (vaultKey) {
      opened = true;
      wipeBytes(vaultKey);
    }
  }
  return opened;
}

export async function createVault(
  catalog: MultiVaultCatalog,
  phrase: string,
  contents: VaultContents = { entries: [] },
): Promise<{ catalog: MultiVaultCatalog; vaultId: string; vaultKey: Uint8Array }> {
  const phraseError = validateSecretPhrase(phrase);
  if (phraseError) {
    throw new Error(phraseError);
  }
  if (await phraseOpensAnyVault(catalog, phrase)) {
    throw new Error('That secret phrase already opens a vault');
  }

  const vaultId = randomId();
  const vaultKey = randomBytes(32);
  const header = await wrapVaultKey(phrase, vaultKey);
  const payload = serializeBlob(await encryptJson(vaultKey, contents));
  return {
    vaultId,
    vaultKey,
    catalog: {
      version: 2,
      vaults: [...catalog.vaults, { vaultId, ...header }],
      payloads: { ...catalog.payloads, [vaultId]: payload },
    },
  };
}

export async function unlockVaultWithPhrase(
  catalog: MultiVaultCatalog,
  phrase: string,
): Promise<UnlockedVault | null> {
  let match: UnlockedVault | null = null;
  let matchCount = 0;

  for (const header of catalog.vaults) {
    const vaultKey = await unwrapVaultKey(phrase, header);
    if (!vaultKey) {
      continue;
    }
    matchCount += 1;
    if (match) {
      wipeBytes(vaultKey);
      wipeBytes(match.vaultKey);
      match = null;
      continue;
    }
    try {
      const contents = await decryptJson<VaultContents>(vaultKey, parseBlob(catalog.payloads[header.vaultId]));
      match = { vaultId: header.vaultId, vaultKey, contents };
    } catch {
      wipeBytes(vaultKey);
    }
  }

  if (matchCount !== 1 || !match) {
    if (match) {
      wipeBytes(match.vaultKey);
    }
    return null;
  }
  return match;
}

export async function saveVaultContents(
  catalog: MultiVaultCatalog,
  vaultId: string,
  vaultKey: Uint8Array,
  contents: VaultContents,
): Promise<MultiVaultCatalog> {
  if (!catalog.vaults.some((header) => header.vaultId === vaultId)) {
    throw new Error('Unknown vault');
  }
  return {
    ...catalog,
    payloads: {
      ...catalog.payloads,
      [vaultId]: serializeBlob(await encryptJson(vaultKey, contents)),
    },
  };
}

export async function changeVaultPhrase(
  catalog: MultiVaultCatalog,
  vaultId: string,
  vaultKey: Uint8Array,
  nextPhrase: string,
): Promise<MultiVaultCatalog> {
  const phraseError = validateSecretPhrase(nextPhrase);
  if (phraseError) {
    throw new Error(phraseError);
  }
  for (const header of catalog.vaults) {
    const openedKey = await unwrapVaultKey(nextPhrase, header);
    if (!openedKey) {
      continue;
    }
    wipeBytes(openedKey);
    if (header.vaultId !== vaultId) {
      throw new Error('That secret phrase already opens a vault');
    }
  }

  const header = await wrapVaultKey(nextPhrase, vaultKey);
  return {
    ...catalog,
    vaults: catalog.vaults.map((item) => (item.vaultId === vaultId ? { vaultId, ...header } : item)),
  };
}

export async function decryptVaultPayload(vaultKey: Uint8Array, payload: string): Promise<VaultContents> {
  return decryptJson<VaultContents>(vaultKey, parseBlob(payload));
}

export async function migrateLegacyVault(
  catalog: MultiVaultCatalog,
  phrase: string,
  contents: VaultContents,
): Promise<{ catalog: MultiVaultCatalog; vaultId: string; vaultKey: Uint8Array }> {
  return createVault(catalog, phrase, contents);
}
