import type { NumberLesson, Progress, Word } from '../types';

// The rules are described under "What a session contains" in docs/ARCHITECTURE.md.

export const LETTER_WORLDS = [
  ['I', 'T', 'A', 'M', 'O'],
  ['E', 'U', 'S', 'L'],
  ['N', 'V', 'K', 'J'],
  ['R', 'P', 'D', 'B'],
  ['Z', 'G', 'C', 'H', 'F'],
  ['Č', 'Ć', 'Š', 'Ž', 'Đ'],
  ['LJ', 'NJ', 'DŽ'],
];
export const LETTER_ORDER = LETTER_WORLDS.flat();
export const NUMBER_STAGES = [[1, 2, 3, 4, 5], [6, 7, 8, 9, 0], [10]];
const NUMBER_ORDER = NUMBER_STAGES.flat();
const HARD_MISSES = 4;

type Item<Id> = { id: Id; done: boolean; hard: boolean; lastSeen: number };

/** The letters of the next session, in playing order. `available` are the letters with data. */
export function pickLetters(progress: Progress, available: string[]): string[] {
  const items = LETTER_ORDER.filter((id) => available.includes(id)).map((id) => ({
    id,
    done: isDone(progress, id),
    ...history(progress, [id]),
  }));
  return pick(items);
}

/** The numbers of the next session, in playing order. `available` are the numbers with data. */
export function pickNumbers(progress: Progress, available: NumberLesson[]): number[] {
  const items = NUMBER_ORDER.flatMap((id) =>
    available
      .filter(({ value }) => value === id)
      .map(({ glyphs }) => ({
        id,
        done: progress.numbers.includes(id),
        ...history(progress, glyphs),
      })),
  );
  return pick(items);
}

/** Call it when the word is about to start, so letters finished in this session count. */
export function nextWord(progress: Progress, words: Word[]): Word | undefined {
  return words.find(
    ({ id, glyphs }) =>
      !progress.words.includes(id) && glyphs.every((glyph) => isDone(progress, glyph)),
  );
}

/** `items` are in teaching order. The sort is stable, so ties keep that order. */
function pick<Id>(items: Item<Id>[]): Id[] {
  const finished = items.filter(({ done }) => done).sort((a, b) => a.lastSeen - b.lastSeen);
  const hard = finished.filter((item) => item.hard);
  const easy = finished.filter((item) => !item.hard);
  const fresh = items.filter(({ done }) => !done).slice(0, 1);

  const order = hard.length >= 2 ? hard : [...hard, ...fresh, ...easy];
  return order.slice(0, 2).map(({ id }) => id);
}

export function isDone(progress: Progress, glyph: string): boolean {
  return progress.glyphs[glyph]?.done ?? false;
}

function history(progress: Progress, glyphs: string[]) {
  const seen = glyphs.flatMap((glyph) => progress.glyphs[glyph] ?? []);
  return {
    hard: seen.some(({ missesPerStroke }) => missesPerStroke.some((n) => n >= HARD_MISSES)),
    lastSeen: Math.min(...seen.map(({ lastSeen }) => Date.parse(lastSeen))),
  };
}
