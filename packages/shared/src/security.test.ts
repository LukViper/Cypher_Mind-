import { describe, expect, it } from 'vitest';
import { decryptBytes, encryptBytes, setAeadBackend } from './aead';
import { createLocalProfile } from './auth';
import { randomBytes } from './random';
import { createEncryptedBackup, serializeBackup } from './backup';
import { createVault, emptyCatalog } from './vaultEngine';

describe('security regression', () => {
  it('keeps backup files free of master passwords and catalog plaintext', async () => {
    const profile = await createLocalProfile('ada', 'correct-horse-battery');
    const created = await createVault(emptyCatalog(), 'amber-anchor-phrase', {
      entries: [
        {
          id: '1',
          title: 'Blue Planet',
          username: 'orbit-user',
          password: 'alpha-secret',
          tags: ['tag-plaintext-marker'],
          customFields: [{ label: 'PIN', value: 'pin-plaintext-marker' }],
          favourite: false,
          created_at: '2026-12-29T00:00:00.000Z',
          updated_at: '2026-12-29T00:00:00.000Z',
          version: 1,
          deleted_flag: false,
        },
      ],
    });
    const backup = serializeBackup(await createEncryptedBackup(profile, 'backup-passphrase'));
    expect(backup).not.toContain('correct-horse-battery');
    expect(backup).not.toContain('amber-anchor-phrase');
    expect(backup).not.toContain('Blue Planet');
    expect(backup).not.toContain('alpha-secret');
    expect(created.catalog.payloads[created.vaultId]).not.toContain('alpha-secret');
    expect(created.catalog.payloads[created.vaultId]).not.toContain('pin-plaintext-marker');
    expect(JSON.stringify(created.catalog)).not.toContain('tag-plaintext-marker');
  });

  it('refuses to encrypt with a wiped key', async () => {
    await expect(encryptBytes(new Uint8Array(32), new Uint8Array([1]))).rejects.toThrow(/locked/);
  });

  it('routes encryption through an injected platform backend', async () => {
    const calls: string[] = [];
    const run = async (mode: 'encrypt' | 'decrypt', key: Uint8Array, iv: Uint8Array, data: Uint8Array) => {
      calls.push(mode);
      const imported = await crypto.subtle.importKey('raw', new Uint8Array(key), 'AES-GCM', false, [mode]);
      return new Uint8Array(await crypto.subtle[mode]({ name: 'AES-GCM', iv: new Uint8Array(iv) }, imported, new Uint8Array(data)));
    };
    const key = randomBytes(32);
    const webBlob = await encryptBytes(key, new Uint8Array([1, 2, 3]));
    setAeadBackend({
      encrypt: (k, iv, d) => run('encrypt', k, iv, d),
      decrypt: (k, iv, d) => run('decrypt', k, iv, d),
    });
    try {
      expect([...(await decryptBytes(key, webBlob))]).toEqual([1, 2, 3]);
      await encryptBytes(key, new Uint8Array([4]));
    } finally {
      setAeadBackend(null);
    }
    expect(calls).toEqual(['decrypt', 'encrypt']);
  });
});
