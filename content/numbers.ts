import type { Glyph, NumberLesson } from '../src/types';

// PLACEHOLDER STROKES: the owner has not yet checked stroke order, direction and shape against
// the Croatian school standard (see "Not final" in docs/ARCHITECTURE.md). Remove this note
// only after that check.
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
  digit('0', 'M50 0 C30 0 18 22 18 50 C18 78 30 100 50 100 C70 100 82 78 82 50 C82 22 70 0 50 0'),
  // Up to the top, then down.
  digit('1', 'M28 32 L56 0 V100'),
  digit('2', 'M20 26 C20 8 34 0 50 0 C68 0 80 11 80 28 C80 50 40 72 18 100 H82'),
  digit(
    '3',
    'M22 14 C30 4 40 0 50 0 C68 0 78 10 78 25 C78 40 66 48 46 48 C68 48 82 58 82 74 C82 90 68 100 50 100 C34 100 24 94 18 82',
  ),
  digit(
    '4',
    'M52 0 L16 66 H84', // down and to the right
    'M62 36 V100', // then the line down
  ),
  digit(
    '5',
    'M30 0 L26 44 C34 38 42 36 50 36 C70 36 82 50 82 68 C82 87 68 100 48 100 C34 100 24 95 18 86', // down and round
    'M30 0 H76', // then the top, left to right
  ),
  // From the top, down the left side, and round to close the loop.
  digit(
    '6',
    'M70 0 C40 12 20 40 20 68 C20 88 33 100 50 100 C67 100 80 88 80 70 C80 53 67 42 50 42 C35 42 22 52 20 68',
  ),
  digit('7', 'M18 0 H82 L40 100'),
  // From the top, to the left first, across the middle, and back up to the start.
  digit(
    '8',
    'M50 0 C32 0 22 10 22 24 C22 52 80 44 80 74 C80 90 68 100 50 100 C32 100 20 90 20 74 C20 44 78 52 78 24 C78 10 68 0 50 0',
  ),
  // From the right, over the top and round to close the loop, then down.
  digit(
    '9',
    'M78 30 C78 12 66 0 49 0 C32 0 20 13 20 30 C20 47 32 58 49 58 C66 58 78 46 78 30 C78 62 66 88 38 100',
  ),
];

export const numbers: NumberLesson[] = [
  ...digits.map(({ id, sound }) => ({ value: Number(id), glyphs: [id], sound })),
  { value: 10, glyphs: ['1', '0'], sound: 'number-10' },
];
