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
export const NUMBER_STAGES = [
  [1, 2, 3, 4, 5],
  [6, 7, 8, 9, 0],
  [10],
  [11, 12, 13, 14, 15],
  [16, 17, 18, 19, 20],
];
const NUMBER_ORDER = NUMBER_STAGES.flat();
const HARD_MISSES = 4;

type Item<Id> = { id: Id; done: boolean; hard: boolean; lastSeen: number };

/** The letters the child may get: the checked ones, and any other that is already finished. */
export function offeredLetters(
  progress: Progress,
  letters: string[],
  checkedGlyphs: string[],
): string[] {
  return letters.filter((id) => isDone(progress, id) || checkedGlyphs.includes(id));
}

/** As for letters, but numbers are not passed over: new ones stop before the first unchecked one. */
export function offeredNumbers(
  progress: Progress,
  numbers: NumberLesson[],
  checkedGlyphs: string[],
): NumberLesson[] {
  const isCounted = ({ value }: NumberLesson) => progress.numbers.includes(value);
  const place = ({ value }: NumberLesson) => NUMBER_ORDER.indexOf(value);
  const blocked = numbers.filter(
    (number) => !isCounted(number) && !number.glyphs.every((id) => checkedGlyphs.includes(id)),
  );
  const stop = Math.min(...blocked.map(place));
  return numbers.filter((number) => isCounted(number) || place(number) < stop);
}

/** The letters of the next session, in playing order. `available` are the offered letters. */
export function pickLetters(progress: Progress, available: string[]): string[] {
  const items = LETTER_ORDER.filter((id) => available.includes(id)).map((id) => ({
    id,
    done: isDone(progress, id),
    ...history(progress, [id]),
  }));
  return pick(items);
}

/** The numbers of the next session, in playing order. `available` are the offered numbers. */
export function pickNumbers(progress: Progress, available: NumberLesson[]): number[] {
  const items = NUMBER_ORDER.flatMap((id) =>
    available
      .filter(({ value }) => value === id)
      .map(({ glyphs }) => ({
        id,
        done: progress.numbers.includes(id),
        ...history(progress, glyphs),
        ...ownDate(progress, id),
      })),
  );
  return pick(items);
}

/**
 * The first word that is not made yet, of those with all their letters done. When all of these are
 * made, the one made longest ago, so they go round.
 */
export function nextWord(progress: Progress, words: Word[]): Word | undefined {
  const madeAt = ({ id }: Word) => progress.words.indexOf(id); // -1 is not made yet
  return words
    .filter(({ glyphs }) => glyphs.every((glyph) => isDone(progress, glyph)))
    .sort((a, b) => madeAt(a) - madeAt(b))[0];
}

/** The finished words, in the order of `words`. */
export function madeWords(progress: Progress, words: Word[]): Word[] {
  return words.filter(({ id }) => progress.words.includes(id));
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

/** Without one the dates of its digits count: see datesOfNumbers. */
function ownDate({ numberSeen }: Progress, value: number) {
  const seen = numberSeen?.[value];
  return seen !== undefined && { lastSeen: Date.parse(seen) };
}

/**
 * A date for every finished number; one without its own gets that of its digits. To be saved before
 * a digit of 11 to 20 is written: from then on the digits do not tell when a number was seen.
 */
export function datesOfNumbers(progress: Progress): Record<string, string> {
  const dates = { ...progress.numberSeen };
  for (const value of progress.numbers) {
    const { lastSeen } = history(progress, [...String(value)]);
    if (Number.isFinite(lastSeen)) dates[value] ??= new Date(lastSeen).toISOString();
  }
  return dates;
}

export function isDone(progress: Progress, glyph: string): boolean {
  return progress.glyphs[glyph]?.done ?? false;
}

export function history(progress: Progress, glyphs: string[]) {
  const seen = glyphs.flatMap((glyph) => progress.glyphs[glyph] ?? []);
  return {
    hard: seen.some(({ missesPerStroke }) => missesPerStroke.some((n) => n >= HARD_MISSES)),
    lastSeen: Math.min(...seen.map(({ lastSeen }) => Date.parse(lastSeen))),
  };
}

/** The last finished number from 1 on, without a gap before it. */
export function lastInRow(numbers: number[]): number {
  let last = 0;
  while (numbers.includes(last + 1)) last++;
  return last;
}
