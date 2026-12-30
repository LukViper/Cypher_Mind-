import { pickRandom } from './csprng';
import { selectQuestions, selectThemes, type ThemeDefinition } from './themes';

export interface MnemonicInput {
  themes: ThemeDefinition[];
  questions: string[];
  answers: string[];
}

export interface VisualAssociation {
  nodes: Array<{ theme: string; cue: string }>;
  caption: string;
}

export interface MnemonicSuggestion {
  phrase: string;
  recallPattern: string;
  visualAssociation: VisualAssociation;
  usedAnswers: boolean;
  entropyDisclaimer: string;
  assistance: 'local' | 'on-device';
}

export interface MnemonicOptions {
  enhanceLocally?: boolean;
  passwordWords?: string[];
  seal?: string;
}

const ENTROPY_DISCLAIMER =
  'Personal associations are memory cues. They do not add cryptographic entropy. The password words come from a fresh CSPRNG recipe.';

const LOCAL_TEMPLATES = [
  (cues: string[]) => `Picture ${cues[0]} beside ${cues[1]}, then let ${cues[2]} interrupt the scene.`,
  (cues: string[]) => `Start with ${cues[0]}. ${cues[1]} opens a hidden door. ${cues[2]} is waiting behind it.`,
  (cues: string[]) => `${cues[0]} keeps a map. ${cues[1]} draws the route. ${cues[2]} hides the destination.`,
  (cues: string[]) => `If ${cues[0]} met ${cues[1]} at midnight, ${cues[2]} would be holding the lantern.`,
];

const ENHANCED_TEMPLATES = [
  (cues: string[], themes: string[]) =>
    `Walk through a ${themes[0].toLowerCase()} stall where ${cues[0]} sits untouched. A ${themes[1].toLowerCase()} poster shows ${cues[1]}. ${cues[2]} signs the corner.`,
  (cues: string[], themes: string[]) =>
    `Tie ${cues[0]} to ${themes[0].toLowerCase()}, ${cues[1]} to ${themes[1].toLowerCase()}, and ${cues[2]} to ${themes[2].toLowerCase()} like three knots on one rope.`,
];

function weavePasswordStory(cues: string[], words: string[], seal: string): string {
  const groups = [words.slice(0, 3), words.slice(3, 6), words.slice(6, 9)];
  return [
    `${cues[0]} carries ${groups[0].join(', ')}.`,
    `${cues[1]} hides ${groups[1].join(', ')}.`,
    `${cues[2]} guards ${groups[2].join(', ')}.`,
    `The seal is ${seal}.`,
  ].join(' ');
}

export function normalizeAnswers(answers: readonly string[], themes: readonly ThemeDefinition[]): string[] {
  return themes.map((theme, index) => {
    const value = answers[index]?.trim() ?? '';
    return value || `your ${theme.label.toLowerCase()} association`;
  });
}

export function createMnemonicSession(catalog?: ThemeDefinition[]): MnemonicInput {
  const themes = selectThemes(catalog);
  return {
    themes,
    questions: selectQuestions(themes),
    answers: ['', '', ''],
  };
}

export function regenerateThemes(catalog?: ThemeDefinition[]): Pick<MnemonicInput, 'themes' | 'questions'> {
  const themes = selectThemes(catalog);
  return { themes, questions: selectQuestions(themes) };
}

export function regenerateQuestions(themes: readonly ThemeDefinition[]): string[] {
  return selectQuestions(themes);
}

export function generateMnemonic(input: MnemonicInput, options: MnemonicOptions = {}): MnemonicSuggestion {
  if (input.themes.length !== 3 || input.questions.length !== 3) {
    throw new Error('Mnemonic generation requires exactly three themes and questions');
  }

  const cues = normalizeAnswers(input.answers, input.themes);
  const usedAnswers = input.answers.every((answer) => answer.trim().length > 0);
  const themeLabels = input.themes.map((theme) => theme.label);
  const enhance = Boolean(options.enhanceLocally);
  const passwordWords = options.passwordWords ?? [];
  const phrase =
    passwordWords.length === 9 && options.seal
      ? weavePasswordStory(cues, passwordWords, options.seal)
      : enhance
        ? pickRandom(ENHANCED_TEMPLATES)(cues, themeLabels)
        : pickRandom(LOCAL_TEMPLATES)(cues);

  const recallPattern =
    passwordWords.length === 9 && options.seal
      ? [
          `1. Recall ${themeLabels[0]}: ${cues[0]} retrieves ${passwordWords.slice(0, 3).join(', ')}`,
          `2. Recall ${themeLabels[1]}: ${cues[1]} retrieves ${passwordWords.slice(3, 6).join(', ')}`,
          `3. Recall ${themeLabels[2]}: ${cues[2]} retrieves ${passwordWords.slice(6, 9).join(', ')}`,
          `4. Close with the seal ${options.seal}.`,
          '5. The password is the nine words, then the seal. The personal answers are cues, not password characters.',
        ].join('\n')
      : [
          `1. Recall ${themeLabels[0]}: ${cues[0]}`,
          `2. Recall ${themeLabels[1]}: ${cues[1]}`,
          `3. Recall ${themeLabels[2]}: ${cues[2]}`,
          '4. Create the password from this mnemonic. The answers themselves are not the password.',
        ].join('\n');

  return {
    phrase,
    recallPattern,
    visualAssociation: {
      nodes: input.themes.map((theme, index) => ({ theme: theme.label, cue: cues[index] })),
      caption: `${cues[0]} → ${cues[1]} → ${cues[2]}`,
    },
    usedAnswers,
    entropyDisclaimer: ENTROPY_DISCLAIMER,
    assistance: enhance ? 'on-device' : 'local',
  };
}

export function mnemonicContainsPassword(suggestion: MnemonicSuggestion, password: string): boolean {
  if (!password) {
    return false;
  }
  const haystack = `${suggestion.phrase}\n${suggestion.recallPattern}\n${suggestion.visualAssociation.caption}`;
  return haystack.includes(password);
}
