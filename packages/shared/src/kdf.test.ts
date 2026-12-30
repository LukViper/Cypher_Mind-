import { describe, expect, it } from 'vitest';
import { createAuthVerifier, verifyMasterPassword } from './kdf';

describe('Argon2id auth verifier', () => {
  it('uses unique salts and verifies the master password', async () => {
    const first = await createAuthVerifier('correct-horse-battery');
    const second = await createAuthVerifier('correct-horse-battery');
    expect(first.salt).not.toBe(second.salt);
    expect(first.verifier).not.toBe(second.verifier);
    expect(first.verifier).not.toContain('correct-horse-battery');
    await expect(verifyMasterPassword('correct-horse-battery', first.salt, first.verifier, first.params)).resolves.toBe(
      true,
    );
    await expect(verifyMasterPassword('wrong-password', first.salt, first.verifier, first.params)).resolves.toBe(false);
  });
});
