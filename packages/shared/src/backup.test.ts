import { describe, expect, it } from 'vitest';
import { createLocalProfile } from './auth';
import { createEncryptedBackup, parseBackup, restoreEncryptedBackup, serializeBackup } from './backup';

describe('encrypted local backup', () => {
  it('round-trips a profile without exposing the master password', async () => {
    const profile = await createLocalProfile('ada', 'correct-horse-battery');
    const backup = await createEncryptedBackup(profile, 'backup-passphrase');
    const serialized = serializeBackup(backup);
    expect(serialized).not.toContain('correct-horse-battery');
    expect(serialized).not.toContain('backup-passphrase');
    expect(backup.payload).not.toContain('vaults');

    const restored = await restoreEncryptedBackup(parseBackup(serialized), 'backup-passphrase');
    expect(restored.username).toBe('ada');
    expect(restored.encryptedCatalog).toBe(profile.encryptedCatalog);
  });

  it('rejects the wrong backup passphrase', async () => {
    const profile = await createLocalProfile('ada', 'correct-horse-battery');
    const backup = await createEncryptedBackup(profile, 'backup-passphrase');
    await expect(restoreEncryptedBackup(backup, 'wrong-passphrase')).rejects.toThrow(/Unable to open the backup/);
  });

  it('rejects malformed files and unsafe key derivation parameters', async () => {
    expect(() => parseBackup('not json')).toThrow(/Invalid backup file/);
    expect(() => parseBackup('null')).toThrow(/Invalid backup file/);
    const profile = await createLocalProfile('ada', 'correct-horse-battery');
    const backup = await createEncryptedBackup(profile, 'backup-passphrase');
    const hostile = serializeBackup({ ...backup, kdf: { ...backup.kdf, memorySize: 50_000_000 } });
    expect(() => parseBackup(hostile)).toThrow(/Unsupported key derivation/);
  });
});
