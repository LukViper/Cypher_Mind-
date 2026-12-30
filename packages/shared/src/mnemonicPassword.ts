import { bytesToBase64 } from './encoding';
import { pickRandom, pickUnique, randomUniform } from './csprng';
import { generateMnemonic, normalizeAnswers, type MnemonicInput, type MnemonicSuggestion } from './mnemonic';
import { strengthFromEntropy, type GeneratedSecret, type PasswordStrength } from './password';
import { randomBytes } from './random';
import { PASSPHRASE_WORDS } from './wordlist';

export const MNEMONIC_PASSWORD_VERSION = 'CM-MNEMONIC-v1';
export const MNEMONIC_WORD_COUNT = 9;
export const MNEMONIC_WORDS_PER_THEME = 3;
export const MNEMONIC_SYMBOLS = '!@#$%&*?';

export interface MnemonicPasswordRecipe {
  version: typeof MNEMONIC_PASSWORD_VERSION;
  salt: string;
  words: string[];
  number: string;
  symbol: string;
}

export interface MnemonicPasswordMapping {
  theme: string;
  question: string;
  answer: string;
  words: string[];
  segment: string;
}

export interface MnemonicPasswordResult {
  recipe: MnemonicPasswordRecipe;
  password: GeneratedSecret;
  suggestion: MnemonicSuggestion;
  mapping: MnemonicPasswordMapping[];
  construction: string;
  entropyDisclaimer: string;
}

const ENTROPY_DISCLAIMER =
  'Personal answers do not add cryptographic entropy. Password strength comes only from the fresh random recipe woven into this mnemonic.';

function log2(value: number): number {
  return Math.log(value) / Math.log(2);
}

export function estimateMnemonicPasswordEntropy(): number {
  return (
    MNEMONIC_WORD_COUNT * log2(PASSPHRASE_WORDS.length) + log2(100) + log2(MNEMONIC_SYMBOLS.length)
  );
}

export function createMnemonicPasswordRecipe(): MnemonicPasswordRecipe {
  return {
    version: MNEMONIC_PASSWORD_VERSION,
    salt: bytesToBase64(randomBytes(16)),
    words: pickUnique(PASSPHRASE_WORDS, MNEMONIC_WORD_COUNT),
    number: String(randomUniform(100)).padStart(2, '0'),
    symbol: pickRandom([...MNEMONIC_SYMBOLS]),
  };
}

export function reconstructMnemonicPassword(recipe: MnemonicPasswordRecipe): string {
  if (recipe.version !== MNEMONIC_PASSWORD_VERSION) {
    throw new Error('Unsupported mnemonic password version');
  }
  if (recipe.words.length !== MNEMONIC_WORD_COUNT) {
    throw new Error('Mnemonic password recipe is incomplete');
  }
  if (!/^\d{2}$/.test(recipe.number) || recipe.symbol.length !== 1 || !MNEMONIC_SYMBOLS.includes(recipe.symbol)) {
    throw new Error('Mnemonic password recipe is invalid');
  }
  return `${recipe.words.join('-')}-${recipe.number}${recipe.symbol}`;
}

export function describeMnemonicConstruction(): string {
  return [
    `${MNEMONIC_PASSWORD_VERSION}:`,
    '1. Keep the three personal answers as memory cues only.',
    '2. Draw nine unique random words, three for each theme.',
    '3. Draw a two-digit number and one symbol.',
    '4. Join the words with hyphens, then append the number and symbol.',
    '5. Tell a story in which each answer retrieves its three password words.',
  ].join('\n');
}

function toGeneratedSecret(value: string): GeneratedSecret {
  const entropyBits = estimateMnemonicPasswordEntropy();
  const strength: PasswordStrength = strengthFromEntropy(entropyBits);
  return {
    value,
    entropyBits,
    strength,
    alphabetSize: PASSPHRASE_WORDS.length,
  };
}

export function buildMnemonicPasswordMapping(
  input: MnemonicInput,
  recipe: MnemonicPasswordRecipe,
): MnemonicPasswordMapping[] {
  const cues = normalizeAnswers(input.answers, input.themes);
  return input.themes.map((theme, index) => {
    const words = recipe.words.slice(index * MNEMONIC_WORDS_PER_THEME, (index + 1) * MNEMONIC_WORDS_PER_THEME);
    return {
      theme: theme.label,
      question: input.questions[index],
      answer: cues[index],
      words,
      segment: words.join('-'),
    };
  });
}

export function createMnemonicPassword(
  input: MnemonicInput,
  options: { enhanceLocally?: boolean; recipe?: MnemonicPasswordRecipe } = {},
): MnemonicPasswordResult {
  if (input.answers.some((answer) => !answer.trim())) {
    throw new Error('Enter one personal association for each theme before creating the password');
  }

  const recipe = options.recipe ?? createMnemonicPasswordRecipe();
  const passwordValue = reconstructMnemonicPassword(recipe);
  const mapping = buildMnemonicPasswordMapping(input, recipe);
  const suggestion = generateMnemonic(input, {
    enhanceLocally: options.enhanceLocally,
    passwordWords: recipe.words,
    seal: `${recipe.number}${recipe.symbol}`,
  });

  return {
    recipe,
    password: toGeneratedSecret(passwordValue),
    suggestion,
    mapping,
    construction: describeMnemonicConstruction(),
    entropyDisclaimer: ENTROPY_DISCLAIMER,
  };
}

export function serializeMnemonicRecipe(recipe: MnemonicPasswordRecipe): string {
  return JSON.stringify(recipe);
}

export function parseMnemonicRecipe(value: string): MnemonicPasswordRecipe {
  const parsed = JSON.parse(value) as MnemonicPasswordRecipe;
  reconstructMnemonicPassword(parsed);
  return parsed;
}
