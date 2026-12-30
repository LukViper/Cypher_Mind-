import { pickRandom, pickUnique } from './csprng';

export interface ThemeDefinition {
  id: string;
  label: string;
  questions: string[];
}

export const THEME_CATALOG: ThemeDefinition[] = [
  {
    id: 'fruits',
    label: 'Fruits',
    questions: [
      'Which fruit do you dislike?',
      'Which fruit reminds you of summer?',
      'What fruit would you never put in a smoothie?',
    ],
  },
  {
    id: 'movies',
    label: 'Movies',
    questions: [
      'What was the first movie you watched?',
      'Which movie can you quote without trying?',
      'Which film setting would you actually live in?',
    ],
  },
  {
    id: 'superheroes',
    label: 'Superheroes',
    questions: [
      'Which superhero villain do you like most?',
      'Which hero would you least want as a roommate?',
      'Which comic city feels most real to you?',
    ],
  },
  {
    id: 'games',
    label: 'Games',
    questions: [
      'Which game did you replay most as a child?',
      'Which game world would you visit for a day?',
      'Which board game always starts an argument?',
    ],
  },
  {
    id: 'books',
    label: 'Books',
    questions: [
      'Which book do you still remember the ending of?',
      'Which fictional library would you hide in?',
      'Which character would you trust with a secret?',
    ],
  },
  {
    id: 'animals',
    label: 'Animals',
    questions: [
      'Which animal would you never keep as a pet?',
      'Which animal did you imitate as a child?',
      'Which animal seems oddly wise to you?',
    ],
  },
  {
    id: 'places',
    label: 'Places',
    questions: [
      'Which place felt huge when you were small?',
      'Which city would you walk through at night?',
      'Which landscape instantly calms you down?',
    ],
  },
  {
    id: 'childhood',
    label: 'Childhood memories',
    questions: [
      'What object from childhood do you still picture clearly?',
      'Which family ritual do you remember most?',
      'Where did you go when you wanted to be alone?',
    ],
  },
  {
    id: 'music',
    label: 'Music',
    questions: [
      'Which song instantly takes you back somewhere?',
      'Which instrument would you learn if time were free?',
      'Which album feels like a specific season?',
    ],
  },
  {
    id: 'history',
    label: 'Historical personalities',
    questions: [
      'Which historical figure would you interview?',
      'Which leader would you least invite to dinner?',
      'Which inventor changed ordinary life the most?',
    ],
  },
];

export const DEFAULT_THEME_COUNT = 3;

export function selectThemes(
  catalog: readonly ThemeDefinition[] = THEME_CATALOG,
  count = DEFAULT_THEME_COUNT,
): ThemeDefinition[] {
  if (catalog.length < count) {
    throw new Error('Theme catalog is too small');
  }
  return pickUnique(catalog, count);
}

export function selectQuestions(themes: readonly ThemeDefinition[]): string[] {
  return themes.map((theme) => pickRandom(theme.questions));
}
