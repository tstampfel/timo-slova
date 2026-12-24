import type { Glyph } from '../src/types';

// PLACEHOLDER STROKES: the owner has not yet checked stroke order, direction and shape against
// the Croatian school standard (see "Not final" in docs/ARCHITECTURE.md). Remove this note
// only after that check.
//
// Strokes are in writing order, and each path runs in the direction of writing.
// y = 0 is the top writing line and y = 100 the bottom one. Use absolute commands and draw
// curves with C or Q, not A: the test relies on it to check that a path stays inside 0-100.
export const letters: Glyph[] = [
  {
    id: 'I',
    kind: 'letter',
    sound: 'sound-i',
    strokes: [{ path: 'M50 0 V100' }],
    words: ['IGLU'],
  },
  {
    id: 'T',
    kind: 'letter',
    sound: 'sound-t',
    strokes: [
      { path: 'M50 0 V100' }, // down
      { path: 'M10 0 H90' }, // then the top bar, left to right
    ],
    words: ['TORTA'],
  },
  {
    id: 'O',
    kind: 'letter',
    sound: 'sound-o',
    // From the top, to the left first, and back to the start.
    strokes: [
      { path: 'M50 0 C28 0 10 22 10 50 C10 78 28 100 50 100 C72 100 90 78 90 50 C90 22 72 0 50 0' },
    ],
    words: ['OKO'],
  },
];
