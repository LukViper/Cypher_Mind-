import { pickRandom, randomUniform, shuffleInPlace } from './csprng';
import { PASSPHRASE_WORDS } from './wordlist';

export interface PasswordOptions {
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  numbers: boolean;
  symbols: boolean;
  excludeAmbiguous?: boolean;
}

export interface PassphraseOptions {
  wordCount: number;
  separator?: string;
  capitalize?: boolean;
  includeNumber?: boolean;
}

export interface GeneratedSecret {
  value: string;
  entropyBits: number;
  strength: PasswordStrength;
  alphabetSize: number;
}

export type PasswordStrength = 'weak' | 'fair' | 'strong' | 'very-strong';

const UPPERCASE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const LOWERCASE = 'abcdefghijklmnopqrstuvwxyz';
const NUMBERS = '0123456789';
const SYMBOLS = '!@#$%^&*()-_=+[]{}:,.?';
const AMBIGUOUS = /[Il1O0o]/g;

function charset(source: string, excludeAmbiguous: boolean): string {
  return excludeAmbiguous ? source.replace(AMBIGUOUS, '') : source;
}

export function buildPasswordAlphabet(options: PasswordOptions): { alphabet: string; required: string[] } {
  const excludeAmbiguous = Boolean(options.excludeAmbiguous);
  const required = [
    options.uppercase ? charset(UPPERCASE, excludeAmbiguous) : '',
    options.lowercase ? charset(LOWERCASE, excludeAmbiguous) : '',
    options.numbers ? charset(NUMBERS, excludeAmbiguous) : '',
    options.symbols ? SYMBOLS : '',
  ].filter(Boolean);

  const alphabet = required.join('') || charset(LOWERCASE, excludeAmbiguous);
  return { alphabet, required: required.length > 0 ? required : [alphabet] };
}

function log2(value: number): number {
  return Math.log(value) / Math.log(2);
}

export function estimatePasswordEntropy(options: PasswordOptions): number {
  const { alphabet, required } = buildPasswordAlphabet(options);
  const length = options.length;
  if (length <= 0 || alphabet.length === 0) {
    return 0;
  }

  let count = 0;
  const classCount = required.length;
  const subsets = 1 << classCount;
  for (let mask = 0; mask < subsets; mask += 1) {
    let removed = '';
    let bits = 0;
    for (let index = 0; index < classCount; index += 1) {
      if (mask & (1 << index)) {
        removed += required[index];
        bits += 1;
      }
    }
    const remaining = alphabet.length - removed.length;
    const term = remaining > 0 ? remaining ** length : 0;
    count += (bits % 2 === 0 ? 1 : -1) * term;
  }

  return count > 0 ? log2(count) : 0;
}

export function estimatePassphraseEntropy(options: PassphraseOptions): number {
  const wordCount = options.wordCount;
  if (wordCount <= 0) {
    return 0;
  }
  const wordEntropy = wordCount * log2(PASSPHRASE_WORDS.length);
  const numberEntropy = options.includeNumber ? log2(10) : 0;
  return wordEntropy + numberEntropy;
}

export function strengthFromEntropy(entropyBits: number): PasswordStrength {
  if (entropyBits < 40) {
    return 'weak';
  }
  if (entropyBits < 60) {
    return 'fair';
  }
  if (entropyBits < 80) {
    return 'strong';
  }
  return 'very-strong';
}

function randomChar(alphabet: string): string {
  return alphabet[randomUniform(alphabet.length)];
}

export function generatePassword(options: PasswordOptions): GeneratedSecret {
  const length = Math.max(1, Math.floor(options.length));
  const { alphabet, required } = buildPasswordAlphabet(options);
  if (length < required.length) {
    throw new Error('Password length is too short for the selected character sets');
  }

  const chars = required.map((set) => randomChar(set));
  while (chars.length < length) {
    chars.push(randomChar(alphabet));
  }
  shuffleInPlace(chars);

  const entropyBits = estimatePasswordEntropy({ ...options, length });
  return {
    value: chars.join(''),
    entropyBits,
    strength: strengthFromEntropy(entropyBits),
    alphabetSize: alphabet.length,
  };
}

export function generatePassphrase(options: PassphraseOptions): GeneratedSecret {
  const wordCount = Math.max(1, Math.floor(options.wordCount));
  const separator = options.separator ?? '-';
  const words = Array.from({ length: wordCount }, () => {
    const word = pickRandom(PASSPHRASE_WORDS);
    return options.capitalize ? `${word[0].toUpperCase()}${word.slice(1)}` : word;
  });
  if (options.includeNumber) {
    words.push(String(randomUniform(10)));
  }
  const entropyBits = estimatePassphraseEntropy({ ...options, wordCount });
  return {
    value: words.join(separator),
    entropyBits,
    strength: strengthFromEntropy(entropyBits),
    alphabetSize: PASSPHRASE_WORDS.length,
  };
}
