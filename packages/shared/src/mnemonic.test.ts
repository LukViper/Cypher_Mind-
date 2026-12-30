import { describe, expect, it } from 'vitest';
import { encryptJson, serializeBlob } from './aead';
import { createMnemonicSession, generateMnemonic, regenerateThemes } from './mnemonic';
import {
  createMnemonicPassword,
  createMnemonicPasswordRecipe,
  estimateMnemonicPasswordEntropy,
  reconstructMnemonicPassword,
} from './mnemonicPassword';
import { randomBytes } from './random';
import { THEME_CATALOG, selectQuestions, selectThemes } from './themes';
import { PASSPHRASE_WORDS } from './wordlist';

describe('theme and question engine', () => {
  it('selects three unique themes and matching questions', () => {
    const themes = selectThemes();
    expect(themes).toHaveLength(3);
    expect(new Set(themes.map((theme) => theme.id)).size).toBe(3);
    const questions = selectQuestions(themes);
    expect(questions).toHaveLength(3);
    questions.forEach((question, index) => {
      expect(themes[index].questions).toContain(question);
    });
  });

  it('can regenerate a different theme set', () => {
    const first = selectThemes()
      .map((theme) => theme.id)
      .join(',');
    let changed = false;
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const next = regenerateThemes()
        .themes.map((theme) => theme.id)
        .join(',');
      if (next !== first) {
        changed = true;
        break;
      }
    }
    expect(changed).toBe(true);
    expect(THEME_CATALOG.length).toBeGreaterThanOrEqual(10);
  });
});

describe('mnemonic generation', () => {
  it('builds a story from answers without treating concatenated answers as the password', () => {
    const session = createMnemonicSession();
    session.answers = ['mango', 'Dune', 'Loki'];
    const created = createMnemonicPassword(session);

    expect(created.suggestion.phrase.toLowerCase()).toContain('mango');
    expect(created.suggestion.phrase).toContain(created.recipe.words[0]);
    expect(created.password.value).not.toBe('mangoDuneLoki');
    expect(created.password.value.toLowerCase()).not.toContain('mangoduneloki');
    expect(created.password.value).not.toMatch(/m4ng0|dun3|l0ki/i);
    expect(created.entropyDisclaimer).toMatch(/do not add cryptographic entropy/i);
    expect(created.mapping).toHaveLength(3);
    expect(created.mapping[0].segment).toBe(created.recipe.words.slice(0, 3).join('-'));
  });

  it('requires personal answers before creating a password', () => {
    const session = createMnemonicSession();
    expect(() => createMnemonicPassword({ ...session, answers: ['', '', ''] })).toThrow(/personal association/i);
  });

  it('handles duplicate answers as cues', () => {
    const session = createMnemonicSession();
    session.answers = ['echo', 'echo', 'echo'];
    const suggestion = generateMnemonic(session);
    expect(suggestion.phrase.toLowerCase().split('echo').length).toBeGreaterThan(2);
    expect(suggestion.visualAssociation.caption).toBe('echo → echo → echo');
  });
});

describe('mnemonic password construction', () => {
  it('reconstructs the same password from the stored recipe', () => {
    const recipe = createMnemonicPasswordRecipe();
    expect(reconstructMnemonicPassword(recipe)).toBe(reconstructMnemonicPassword(recipe));
    expect(recipe.words).toHaveLength(9);
    expect(new Set(recipe.words).size).toBe(9);
    recipe.words.forEach((word) => {
      expect(PASSPHRASE_WORDS).toContain(word);
    });
  });

  it('regenerates an independent password and recipe', () => {
    const session = createMnemonicSession();
    session.answers = ['plum', 'Alien', 'rook'];
    const first = createMnemonicPassword(session);
    const second = createMnemonicPassword(session);
    expect(second.password.value).not.toBe(first.password.value);
    expect(second.recipe.salt).not.toBe(first.recipe.salt);
    expect(second.recipe.words.join('-')).not.toBe(first.recipe.words.join('-'));
  });

  it('counts entropy only from the random recipe', () => {
    const session = createMnemonicSession();
    session.answers = ['mango', 'Dune', 'Loki'];
    const created = createMnemonicPassword(session);
    const expected = 9 * Math.log2(PASSPHRASE_WORDS.length) + Math.log2(100) + Math.log2(8);
    expect(estimateMnemonicPasswordEntropy()).toBeCloseTo(expected, 8);
    expect(created.password.entropyBits).toBeCloseTo(expected, 8);
    expect(created.password.entropyBits).toBeGreaterThan(80);
  });

  it('does not reuse a recipe across regenerations of the same answers', () => {
    const session = createMnemonicSession();
    session.answers = ['mango', 'Dune', 'Loki'];
    const first = createMnemonicPassword(session);
    const rebuilt = createMnemonicPassword(session, { recipe: first.recipe });
    expect(rebuilt.password.value).toBe(first.password.value);
    const regenerated = createMnemonicPassword(session);
    expect(regenerated.password.value).not.toBe(first.password.value);
  });
});

describe('encrypted credential persistence', () => {
  it('does not leak passwords or mnemonic answers in ciphertext', async () => {
    const session = createMnemonicSession();
    session.answers = ['secret-mango', 'secret-dune', 'secret-loki'];
    const created = createMnemonicPassword(session);
    const payload = {
      title: 'Blue Planet',
      username: 'orbit-user',
      password: created.password.value,
      notes: 'Encrypted reconstruction recipe stored only if the user opted in.',
    };
    const blob = serializeBlob(await encryptJson(randomBytes(32), payload));
    expect(blob).not.toContain(created.password.value);
    expect(blob).not.toContain('Blue Planet');
    expect(blob).not.toContain('orbit-user');
    session.answers.forEach((answer) => {
      expect(blob).not.toContain(answer);
    });
  });
});
