import { describe, expect, it } from 'vitest';
import { authenticateLocalProfile, createLocalProfile } from './auth';
import { decryptBytes, encryptBytes } from './aead';
import { randomBytes } from './random';

describe('local master-password authentication', () => {
  it('registers and authenticates with the master password', async () => {
    const profile = await createLocalProfile('ada', 'correct-horse-battery');
    expect(profile.username).toBe('ada');
    expect(profile.authVerifier).not.toContain('correct-horse-battery');
    expect(JSON.stringify(profile)).not.toContain('correct-horse-battery');
    expect(profile.authSalt).toBeTruthy();
    expect(profile.catalogSalt).not.toBe(profile.authSalt);
    expect(profile.encryptedCatalog).not.toContain('vaults');

    const result = await authenticateLocalProfile(profile, 'correct-horse-battery');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.catalog.vaults).toEqual([]);
    }
  });

  it('rejects an incorrect master password', async () => {
    const profile = await createLocalProfile('ada', 'correct-horse-battery');
    const result = await authenticateLocalProfile(profile, 'wrong-password');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe('invalid');
      expect(result.profile.failedAttempts).toBe(1);
    }
  });

  it('locks the profile after repeated failures', async () => {
    let profile = await createLocalProfile('ada', 'correct-horse-battery');
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const result = await authenticateLocalProfile(profile, 'wrong-password', 1_000);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        profile = result.profile;
      }
    }
    const locked = await authenticateLocalProfile(profile, 'correct-horse-battery', 1_000);
    expect(locked.ok).toBe(false);
    if (!locked.ok) {
      expect(locked.reason).toBe('locked');
    }
  });
});

describe('input validation', () => {
  it('rejects a short username and a short master password', async () => {
    await expect(createLocalProfile('ab', 'correct-horse-battery')).rejects.toThrow(/Username/);
    await expect(createLocalProfile('ada', 'short')).rejects.toThrow(/Master password/);
  });
});

describe('AES-GCM', () => {
  it('round-trips and detects tampering', async () => {
    const key = randomBytes(32);
    const blob = await encryptBytes(key, new TextEncoder().encode('secret-entry'));
    const plaintext = await decryptBytes(key, blob);
    expect(new TextDecoder().decode(plaintext)).toBe('secret-entry');

    await expect(
      decryptBytes(key, { ...blob, ciphertext: `${blob.ciphertext.slice(0, -2)}aa` }),
    ).rejects.toThrow();
  });
});
