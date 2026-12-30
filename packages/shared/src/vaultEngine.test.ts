import { describe, expect, it } from 'vitest';
import { authenticateLocalProfile, createLocalProfile, reencryptCatalog } from './auth';
import {
  assessCatalogMetadata,
  changeVaultPhrase,
  createVault,
  decryptVaultPayload,
  emptyCatalog,
  migrateLegacyVault,
  saveVaultContents,
  unlockVaultWithPhrase,
  wipeBytes,
  type VaultContents,
} from './vaultEngine';

const PHRASE_A = 'amber-anchor-phrase';
const PHRASE_B = 'cobalt-compass-phrase';

function sampleContents(title: string, password: string): VaultContents {
  return {
    entries: [
      {
        id: 'entry-1',
        title,
        username: 'orbit-user',
        password,
        favourite: true,
        category: 'login',
        created_at: '2026-12-29T00:00:00.000Z',
        updated_at: '2026-12-29T00:00:00.000Z',
        version: 1,
        deleted_flag: false,
      },
    ],
  };
}

describe('independent vault engine', () => {
  it('creates isolated vaults with independent phrases and keys', async () => {
    const first = await createVault(emptyCatalog(), PHRASE_A, sampleContents('Blue Planet', 'alpha-secret'));
    const second = await createVault(first.catalog, PHRASE_B, sampleContents('Lost Galaxy', 'bravo-secret'));

    expect(second.catalog.vaults).toHaveLength(2);
    expect(first.vaultKey).not.toEqual(second.vaultKey);
    expect(second.catalog.vaults[0].kdfSalt).not.toBe(second.catalog.vaults[1].kdfSalt);

    const openedA = await unlockVaultWithPhrase(second.catalog, PHRASE_A);
    const openedB = await unlockVaultWithPhrase(second.catalog, PHRASE_B);
    expect(openedA?.contents.entries[0].title).toBe('Blue Planet');
    expect(openedB?.contents.entries[0].title).toBe('Lost Galaxy');
    expect(openedA?.vaultId).not.toBe(openedB?.vaultId);

    await expect(decryptVaultPayload(openedA!.vaultKey, second.catalog.payloads[openedB!.vaultId])).rejects.toThrow();
    wipeBytes(openedA?.vaultKey);
    wipeBytes(openedB?.vaultKey);
    wipeBytes(first.vaultKey);
    wipeBytes(second.vaultKey);
  });

  it('rejects incorrect phrases without returning vault contents', async () => {
    const created = await createVault(emptyCatalog(), PHRASE_A, sampleContents('Blue Planet', 'alpha-secret'));
    await expect(unlockVaultWithPhrase(created.catalog, 'wrong-phrase-value')).resolves.toBeNull();
    wipeBytes(created.vaultKey);
  });

  it('detects tampered vault ciphertext', async () => {
    const created = await createVault(emptyCatalog(), PHRASE_A, sampleContents('Blue Planet', 'alpha-secret'));
    const vaultId = created.vaultId;
    const tampered = {
      ...created.catalog,
      payloads: {
        ...created.catalog.payloads,
        [vaultId]: created.catalog.payloads[vaultId].replace(/[A-Za-z0-9]/, 'A'),
      },
    };
    await expect(unlockVaultWithPhrase(tampered, PHRASE_A)).resolves.toBeNull();
    wipeBytes(created.vaultKey);
  });

  it('rotates a phrase without exposing the previous phrase', async () => {
    const created = await createVault(emptyCatalog(), PHRASE_A, sampleContents('Blue Planet', 'alpha-secret'));
    const rotated = await changeVaultPhrase(created.catalog, created.vaultId, created.vaultKey, 'new-secret-phrase');
    await expect(unlockVaultWithPhrase(rotated, PHRASE_A)).resolves.toBeNull();
    const opened = await unlockVaultWithPhrase(rotated, 'new-secret-phrase');
    expect(opened?.contents.entries[0].password).toBe('alpha-secret');
    wipeBytes(opened?.vaultKey);
    wipeBytes(created.vaultKey);
  });

  it('prevents a lost phrase from opening another vault', async () => {
    const first = await createVault(emptyCatalog(), PHRASE_A, sampleContents('Blue Planet', 'alpha-secret'));
    const second = await createVault(first.catalog, PHRASE_B, sampleContents('Lost Galaxy', 'bravo-secret'));
    await expect(unlockVaultWithPhrase(second.catalog, 'lost-phrase-value')).resolves.toBeNull();
    const opened = await unlockVaultWithPhrase(second.catalog, PHRASE_B);
    expect(opened?.contents.entries[0].title).toBe('Lost Galaxy');
    wipeBytes(opened?.vaultKey);
    wipeBytes(first.vaultKey);
    wipeBytes(second.vaultKey);
  });

  it('supports concurrent unlocks of different vaults', async () => {
    const first = await createVault(emptyCatalog(), PHRASE_A, sampleContents('Blue Planet', 'alpha-secret'));
    const second = await createVault(first.catalog, PHRASE_B, sampleContents('Lost Galaxy', 'bravo-secret'));
    const [openedA, openedB] = await Promise.all([
      unlockVaultWithPhrase(second.catalog, PHRASE_A),
      unlockVaultWithPhrase(second.catalog, PHRASE_B),
    ]);
    expect(openedA?.contents.entries[0].password).toBe('alpha-secret');
    expect(openedB?.contents.entries[0].password).toBe('bravo-secret');
    wipeBytes(openedA?.vaultKey);
    wipeBytes(openedB?.vaultKey);
    wipeBytes(first.vaultKey);
    wipeBytes(second.vaultKey);
  });

  it('wipes a vault key so later decryption fails', async () => {
    const created = await createVault(emptyCatalog(), PHRASE_A, sampleContents('Blue Planet', 'alpha-secret'));
    const opened = await unlockVaultWithPhrase(created.catalog, PHRASE_A);
    wipeBytes(opened!.vaultKey);
    expect(Array.from(opened!.vaultKey).every((byte) => byte === 0)).toBe(true);
    await expect(decryptVaultPayload(opened!.vaultKey, created.catalog.payloads[created.vaultId])).rejects.toThrow();
    wipeBytes(created.vaultKey);
  });

  it('does not leak phrases, titles, or passwords through an encrypted catalog', async () => {
    const profile = await createLocalProfile('ada', 'correct-horse-battery');
    const created = await createVault(emptyCatalog(), PHRASE_A, sampleContents('Blue Planet', 'alpha-secret'));
    const updatedProfile = await reencryptCatalog('correct-horse-battery', profile, created.catalog);
    const serialized = JSON.stringify(updatedProfile);
    expect(serialized).not.toContain(PHRASE_A);
    expect(serialized).not.toContain('Blue Planet');
    expect(serialized).not.toContain('alpha-secret');

    const auth = await authenticateLocalProfile(updatedProfile, 'correct-horse-battery');
    expect(auth.ok).toBe(true);
    if (auth.ok) {
      const metadata = assessCatalogMetadata(auth.catalog as typeof created.catalog);
      expect(metadata.vaultCount).toBe(1);
      expect(metadata.hasGenuineFlag).toBe(false);
    }
    wipeBytes(created.vaultKey);
  });

  it('rejects a phrase that already opens another vault', async () => {
    const first = await createVault(emptyCatalog(), PHRASE_A, sampleContents('Blue Planet', 'alpha-secret'));
    await expect(createVault(first.catalog, PHRASE_A, sampleContents('Lost Galaxy', 'bravo-secret'))).rejects.toThrow(
      /already opens a vault/,
    );
    wipeBytes(first.vaultKey);
  });

  it('migrates legacy contents onto a new independent vault key', async () => {
    const legacyKey = new Uint8Array(32).fill(7);
    const migrated = await migrateLegacyVault(emptyCatalog(), PHRASE_A, sampleContents('Blue Planet', 'alpha-secret'));
    expect(migrated.vaultKey).not.toEqual(legacyKey);
    const opened = await unlockVaultWithPhrase(migrated.catalog, PHRASE_A);
    expect(opened?.contents.entries[0].title).toBe('Blue Planet');
    expect(opened?.vaultKey).toEqual(migrated.vaultKey);
    wipeBytes(opened?.vaultKey);
    wipeBytes(migrated.vaultKey);
  });

  it('documents metadata that remains after catalog decryption', async () => {
    const first = await createVault(emptyCatalog(), PHRASE_A, sampleContents('Blue Planet', 'alpha-secret'));
    const second = await createVault(first.catalog, PHRASE_B, sampleContents('Lost Galaxy', 'bravo-secret'));
    const profile = await createLocalProfile('ada', 'correct-horse-battery');
    const updatedProfile = await reencryptCatalog('correct-horse-battery', profile, second.catalog);
    const serialized = JSON.stringify(updatedProfile);
    expect(serialized).not.toContain(PHRASE_A);
    expect(serialized).not.toContain(PHRASE_B);
    expect(serialized).not.toContain('Blue Planet');
    expect(serialized).not.toContain('Lost Galaxy');

    const auth = await authenticateLocalProfile(updatedProfile, 'correct-horse-battery');
    expect(auth.ok).toBe(true);
    if (auth.ok) {
      const metadata = assessCatalogMetadata(auth.catalog as typeof second.catalog);
      expect(metadata.vaultCount).toBe(2);
      expect(Object.keys(metadata.payloadSizes)).toHaveLength(2);
      expect(metadata.hasGenuineFlag).toBe(false);
    }
    wipeBytes(first.vaultKey);
    wipeBytes(second.vaultKey);
  });

  it('saves updated contents only for the unlocked vault', async () => {
    const first = await createVault(emptyCatalog(), PHRASE_A, sampleContents('Blue Planet', 'alpha-secret'));
    const second = await createVault(first.catalog, PHRASE_B, sampleContents('Lost Galaxy', 'bravo-secret'));
    const openedA = await unlockVaultWithPhrase(second.catalog, PHRASE_A);
    const nextCatalog = await saveVaultContents(second.catalog, openedA!.vaultId, openedA!.vaultKey, {
      entries: [{ ...openedA!.contents.entries[0], title: 'Red Horizon', version: 2 }],
    });
    const reopenedA = await unlockVaultWithPhrase(nextCatalog, PHRASE_A);
    const reopenedB = await unlockVaultWithPhrase(nextCatalog, PHRASE_B);
    expect(reopenedA?.contents.entries[0].title).toBe('Red Horizon');
    expect(reopenedB?.contents.entries[0].title).toBe('Lost Galaxy');
    wipeBytes(openedA?.vaultKey);
    wipeBytes(reopenedA?.vaultKey);
    wipeBytes(reopenedB?.vaultKey);
    wipeBytes(first.vaultKey);
    wipeBytes(second.vaultKey);
  });
});
