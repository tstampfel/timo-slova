import type { Glyph, NumberLesson } from '../src/types';

// PLACEHOLDER STROKES: Shapes follow the school standard. Stroke order and direction are not
// checked yet. See "Not final" in docs/ARCHITECTURE.md. Remove this note only after that check.
//
// The same path rules as in letters.ts apply.
function digit(id: string, ...paths: string[]): Glyph {
  return {
    id,
    kind: 'digit',
    sound: `number-${id}`,
    strokes: paths.map((path) => ({ path })),
    words: [],
  };
}

export const digits: Glyph[] = [
  // From the top, to the left first, and back to the start.
  digit('0', 'M50 0 C28 0 12 22 12 50 C12 78 28 100 50 100 C72 100 88 78 88 50 C88 22 72 0 50 0'),
  // Up to the top, then down.
  digit('1', 'M36 25 L54 0 V100'),
  digit('2', 'M20 26 C20 8 34 0 50 0 C68 0 80 11 80 28 C80 50 40 72 18 100 H82'),
  digit(
    '3',
    'M22 14 C30 4 40 0 50 0 C68 0 78 10 78 25 C78 40 66 48 46 48 C68 48 82 58 82 74 C82 90 68 100 50 100 C34 100 24 94 18 82',
  ),
  digit(
    '4',
    'M60 0 L15 70 H85', // down to the left, then to the right
    'M60 0 V100', // then from the same start, straight down
  ),
  digit(
    '5',
    'M30 0 V42 H46 C66 42 78 54 78 71 C78 88 66 100 48 100 C36 100 26 96 20 88', // down, to the right and round
    'M30 0 H72', // then the top, left to right
  ),
  // From the right, over the top, down the left side, and round to close the loop.
  digit(
    '6',
    'M72 6 C66 2 60 0 54 0 C34 0 20 26 20 64 C20 87 32 100 50 100 C67 100 80 88 80 71 C80 54 67 42 50 42 C35 42 22 50 20 64',
  ),
  digit('7', 'M18 0 H82 L40 100'),
  // From the top, to the left first, across the middle, and back up to the start.
  digit(
    '8',
    'M50 0 C32 0 22 10 22 24 C22 52 80 44 80 74 C80 90 68 100 50 100 C32 100 20 90 20 74 C20 44 78 52 78 24 C78 10 68 0 50 0',
  ),
  // From the right, over the top and round to close the loop, then down and round to the left.
  digit(
    '9',
    'M80 28 C80 11 68 0 52 0 C36 0 24 12 24 28 C24 44 36 56 52 56 C68 56 80 45 80 28 V44 C80 78 70 100 48 100 C38 100 30 97 24 91',
  ),
];

export const numbers: NumberLesson[] = [
  ...digits.map(({ id, sound }) => ({ value: Number(id), glyphs: [id], sound })),
  { value: 10, glyphs: ['1', '0'], sound: 'number-10' },
];
