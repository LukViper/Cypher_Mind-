import { describe, expect, it } from 'vitest';
import {
  estimatePassphraseEntropy,
  estimatePasswordEntropy,
  generatePassphrase,
  generatePassword,
  strengthFromEntropy,
} from './password';
import { PASSPHRASE_WORDS } from './wordlist';

const FULL = {
  length: 20,
  uppercase: true,
  lowercase: true,
  numbers: true,
  symbols: true,
};

describe('password generator', () => {
  it('honours length and selected character sets', () => {
    const generated = generatePassword(FULL);
    expect(generated.value).toHaveLength(20);
    expect(generated.value).toMatch(/[A-Z]/);
    expect(generated.value).toMatch(/[a-z]/);
    expect(generated.value).toMatch(/[0-9]/);
    expect(generated.value).toMatch(/[^A-Za-z0-9]/);
    expect(generated.value).toMatch(/^[A-Za-z0-9!@#$%^&*()\-_=+[\]{}:,.?]+$/);
  });

  it('can exclude ambiguous characters', () => {
    const generated = generatePassword({ ...FULL, length: 32, excludeAmbiguous: true });
    expect(generated.value).not.toMatch(/[Il1O0o]/);
  });

  it('regenerates a different password', () => {
    const first = generatePassword(FULL).value;
    const second = generatePassword(FULL).value;
    expect(second).not.toBe(first);
  });

  it('reports entropy from the constrained alphabet, not from personal data', () => {
    const options = { length: 16, uppercase: false, lowercase: true, numbers: false, symbols: false };
    const entropy = estimatePasswordEntropy(options);
    expect(entropy).toBeCloseTo(16 * Math.log2(26), 8);
    expect(generatePassword(options).entropyBits).toBeCloseTo(entropy, 8);
    expect(strengthFromEntropy(20)).toBe('weak');
    expect(strengthFromEntropy(90)).toBe('very-strong');
  });

  it('generates passphrases from the word list', () => {
    const generated = generatePassphrase({ wordCount: 6, includeNumber: true });
    const parts = generated.value.split('-');
    expect(parts).toHaveLength(7);
    expect(parts.slice(0, 6).every((word) => PASSPHRASE_WORDS.includes(word as (typeof PASSPHRASE_WORDS)[number]))).toBe(
      true,
    );
    expect(generated.entropyBits).toBeCloseTo(estimatePassphraseEntropy({ wordCount: 6, includeNumber: true }), 8);
  });
});
