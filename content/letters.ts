import type { Glyph } from '../src/types';

// PLACEHOLDER STROKES: the owner has not yet checked stroke order, direction and shape against
// the Croatian school standard (see "Not final" in docs/ARCHITECTURE.md). Remove this note
// only after that check.
//
// Strokes are in writing order, and each path runs in the direction of writing.
// y = 0 is the top writing line and y = 100 the bottom one. Use absolute commands and draw
// curves with C or Q, not A: the test relies on it to check that a path stays on the card.
//
// The order in this list does not matter: LETTER_ORDER in src/engine/session.ts decides.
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
  {
    id: 'A',
    kind: 'letter',
    sound: 'sound-a',
    strokes: [
      { path: 'M50 0 L13 100' }, // from the top, down to the left
      { path: 'M50 0 L87 100' }, // from the same start, down to the right
      { path: 'M28 60 H72' }, // then the bar, left to right
    ],
    words: ['AUTO'],
  },
  {
    id: 'M',
    kind: 'letter',
    sound: 'sound-m',
    strokes: [
      { path: 'M20 0 L4 100' }, // the left leg, down
      { path: 'M20 0 L50 100 L80 0 L96 100' }, // from the same start: down, up and down
    ],
    words: ['MAČKA'],
  },
  {
    id: 'E',
    kind: 'letter',
    sound: 'sound-e',
    strokes: [
      { path: 'M28 0 V100' }, // down
      { path: 'M28 0 H72' }, // then the bars, left to right: top,
      { path: 'M28 46 H68' }, // middle
      { path: 'M28 100 H76' }, // and bottom
    ],
    words: ['EKRAN'],
  },
  {
    id: 'U',
    kind: 'letter',
    sound: 'sound-u',
    strokes: [
      { path: 'M22 0 V66 C22 88 32 100 48 100 C63 100 74 92 78 78' }, // down and around to the right
      { path: 'M78 0 V100' }, // then the right side, down
    ],
    words: ['UHO'],
  },
  {
    id: 'S',
    kind: 'letter',
    sound: 'sound-s',
    // From the top right, to the left first, down to the bottom left.
    strokes: [
      {
        path: 'M73 10 C67 3 59 0 51 0 C36 0 27 10 27 24 C27 38 38 44 51 50 C65 56 77 62 77 77 C77 91 66 100 50 100 C39 100 29 95 22 86',
      },
    ],
    words: ['SUNCE'],
  },
  {
    id: 'L',
    kind: 'letter',
    sound: 'sound-l',
    strokes: [{ path: 'M28 0 V100 H76' }], // down, then right without lifting
    words: ['LOPTA'],
  },
  {
    id: 'N',
    kind: 'letter',
    sound: 'sound-n',
    // Order and direction after Čitam i pišem 1, Pisančica A (Alfa).
    strokes: [
      { path: 'M20 0 V100' }, // the left side, down
      { path: 'M20 0 L80 100' }, // from the same start, down to the right
      { path: 'M80 0 V100' }, // then the right side, down
    ],
    words: ['NOS'],
  },
  {
    id: 'V',
    kind: 'letter',
    sound: 'sound-v',
    // Order and direction after Čitam i pišem 1, Pisančica A (Alfa).
    strokes: [
      { path: 'M18 0 L50 100' }, // from the top left, down to the middle
      { path: 'M82 0 L50 100' }, // from the top right, down to the same point
    ],
    words: ['VLAK'],
  },
  {
    id: 'K',
    kind: 'letter',
    sound: 'sound-k',
    // Order and direction after Čitam i pišem 1, Pisančica A (Alfa).
    strokes: [
      { path: 'M24 0 V100' }, // down
      { path: 'M74 0 L24 50' }, // from the top right, in to the middle
      { path: 'M37 37 L83 100' }, // from that line, down to the right
    ],
    words: ['KUĆA'],
  },
  {
    id: 'J',
    kind: 'letter',
    sound: 'sound-j',
    // Placeholder: order and direction have no source yet.
    strokes: [{ path: 'M62 0 V96 C62 109 54 115 40 115' }], // down below the bottom line, then to the left
    words: ['JABUKA'],
  },
];
