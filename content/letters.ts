import type { Glyph } from '../src/types';

// Every letter has a note that says where its stroke order and direction come from. Placeholder
// means that the owner has not checked them yet: see "Not final" in docs/ARCHITECTURE.md. Change
// that note only after the check.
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
    // Order and direction after Čitam i pišem 1, Pisančica A (Alfa).
    strokes: [{ path: 'M50 0 V100' }],
    words: ['IGLU'],
  },
  {
    id: 'T',
    kind: 'letter',
    sound: 'sound-t',
    // Order and direction after Čitam i pišem 1, Pisančica A (Alfa).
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
    // Order and direction after Čitam i pišem 1, Pisančica A (Alfa).
    // From the upper right, over the top to the left, and back to the start.
    strokes: [
      {
        path: 'M78.3 14.6 C62.7 -4.9 37.3 -4.9 21.7 14.6 C6.1 34.1 6.1 65.9 21.7 85.4 C37.3 104.9 62.7 104.9 78.3 85.4 C93.9 65.9 93.9 34.1 78.3 14.6',
      },
    ],
    words: ['OKO'],
  },
  {
    id: 'A',
    kind: 'letter',
    sound: 'sound-a',
    // Order and direction after Čitam i pišem 1, Pisančica A (Alfa).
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
    // Order and direction after Čitam i pišem 1, Pisančica A (Alfa).
    strokes: [
      { path: 'M20 0 L4 100' }, // the left leg, down
      { path: 'M20 0 L50 100' }, // from the same start, down to the middle
      { path: 'M80 0 L50 100' }, // from the top right, down to the same point
      { path: 'M80 0 L96 100' }, // from that start, the right leg, down
    ],
    words: ['MAČKA'],
  },
  {
    id: 'E',
    kind: 'letter',
    sound: 'sound-e',
    // Order and direction after Čitam i pišem 1, Pisančica A (Alfa).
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
    // Order and direction after Čitam i pišem 1, Pisančica A (Alfa).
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
    // Placeholder: order and direction have no source yet.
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
    // Order and direction after Čitam i pišem 1, Pisančica A (Alfa).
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
  {
    id: 'R',
    kind: 'letter',
    sound: 'sound-r',
    // Placeholder: order and direction have no source yet.
    strokes: [
      { path: 'M26 0 V100' }, // the stem, down
      { path: 'M26 0 H46 C62 0 72 9 72 24 C72 39 62 48 46 48 H26' }, // from the same start, the bowl
      { path: 'M46 48 L82 100' }, // then the leg, down to the right
    ],
    words: ['RAKETA'],
  },
  {
    id: 'P',
    kind: 'letter',
    sound: 'sound-p',
    // Placeholder: order and direction have no source yet.
    strokes: [
      { path: 'M26 0 V100' }, // the stem, down
      { path: 'M26 0 H46 C62 0 72 9 72 24 C72 39 62 48 46 48 H26' }, // from the same start, the bowl
    ],
    words: ['PAS'],
  },
  {
    id: 'D',
    kind: 'letter',
    sound: 'sound-d',
    // Placeholder: order and direction have no source yet.
    strokes: [
      { path: 'M22 0 V100' }, // the stem, down
      { path: 'M22 0 H46 C74 0 90 20 90 50 C90 80 74 100 46 100 H22' }, // from the same start, the bowl
    ],
    words: ['DRVO'],
  },
  {
    id: 'B',
    kind: 'letter',
    sound: 'sound-b',
    // Placeholder: order and direction have no source yet.
    strokes: [
      { path: 'M24 0 V100' }, // the stem, down
      { path: 'M24 0 H44 C60 0 70 9 70 22 C70 36 60 45 44 45 H24' }, // from the same start, the top bowl
      { path: 'M24 45 H46 C64 45 76 55 76 72 C76 89 64 100 46 100 H24' }, // then the bottom bowl
    ],
    words: ['BROD'],
  },
  {
    id: 'Z',
    kind: 'letter',
    sound: 'sound-z',
    // Placeholder: order and direction have no source yet.
    // The top bar, slanted down to the left, and the bottom bar.
    strokes: [{ path: 'M23 0 H78 L21 100 H79' }],
    words: ['ZMAJ'],
  },
  {
    id: 'G',
    kind: 'letter',
    sound: 'sound-g',
    // Placeholder: order and direction have no source yet.
    // From the top right, round to the left and the bottom, then up and in to the left.
    strokes: [
      {
        path: 'M82 14 C74 5 64 0 53 0 C29 0 13 22 13 50 C13 78 29 100 53 100 C66 100 76 95 84 86 V46 H58',
      },
    ],
    words: ['GLJIVA'],
  },
  {
    id: 'C',
    kind: 'letter',
    sound: 'sound-c',
    // Placeholder: order and direction have no source yet.
    // From the top right, round to the left and the bottom.
    strokes: [
      { path: 'M82 15 C74 5 64 0 54 0 C30 0 13 22 13 50 C13 78 30 100 54 100 C66 100 76 95 84 85' },
    ],
    words: ['CVIJET'],
  },
  {
    id: 'H',
    kind: 'letter',
    sound: 'sound-h',
    // Placeholder: order and direction have no source yet.
    strokes: [
      { path: 'M20 0 V100' }, // the left line, down
      { path: 'M80 0 V100' }, // the right line, down
      { path: 'M20 46 H80' }, // then the bar, left to right
    ],
    words: ['HOBOTNICA'],
  },
  {
    id: 'F',
    kind: 'letter',
    sound: 'sound-f',
    // Placeholder: order and direction have no source yet.
    strokes: [
      { path: 'M28 0 V100' }, // down
      { path: 'M28 0 H74' }, // the top bar, left to right
      { path: 'M28 46 H70' }, // then the middle bar, left to right
    ],
    words: ['FOKA'],
  },
  {
    id: 'Č',
    kind: 'letter',
    sound: 'sound-ch',
    // Placeholder: order and direction have no source yet.
    // The C, from the top right, then the mark, down and up again.
    strokes: [
      { path: 'M82 15 C74 5 64 0 54 0 C30 0 13 22 13 50 C13 78 30 100 54 100 C66 100 76 95 84 85' },
      { path: 'M40 -17 L54 -4 L68 -17' },
    ],
    words: ['ČARAPA'],
  },
  {
    id: 'Ć',
    kind: 'letter',
    sound: 'sound-cj',
    // Placeholder: order and direction have no source yet.
    // The C, from the top right, then the mark, down to the left.
    strokes: [
      { path: 'M82 15 C74 5 64 0 54 0 C30 0 13 22 13 50 C13 78 30 100 54 100 C66 100 76 95 84 85' },
      { path: 'M64 -17 L52 -4' },
    ],
    words: ['ĆEVAPI'],
  },
  {
    id: 'Š',
    kind: 'letter',
    sound: 'sound-sh',
    // Placeholder: order and direction have no source yet.
    // The S, from the top right, then the mark, down and up again.
    strokes: [
      {
        path: 'M73 10 C67 3 59 0 51 0 C36 0 27 10 27 24 C27 38 38 44 51 50 C65 56 77 62 77 77 C77 91 66 100 50 100 C39 100 29 95 22 86',
      },
      { path: 'M37 -17 L51 -4 L65 -17' },
    ],
    words: ['ŠEŠIR'],
  },
  {
    id: 'Ž',
    kind: 'letter',
    sound: 'sound-zh',
    // Placeholder: order and direction have no source yet.
    strokes: [
      { path: 'M23 0 H78 L21 100 H79' }, // the Z, from the top left
      { path: 'M37 -17 L51 -4 L65 -17' }, // then the mark, down and up again
    ],
    words: ['ŽABA'],
  },
  {
    id: 'Đ',
    kind: 'letter',
    sound: 'sound-dj',
    // Placeholder: order and direction have no source yet.
    strokes: [
      { path: 'M22 0 V100' }, // the stem, down
      { path: 'M22 0 H46 C74 0 90 20 90 50 C90 80 74 100 46 100 H22' }, // from the same start, the bowl
      { path: 'M8 46 H46' }, // then the short bar, left to right
    ],
    words: ['ĐAK'],
  },
  {
    id: 'LJ',
    kind: 'letter',
    sound: 'sound-lj',
    // Placeholder: order and direction have no source yet.
    strokes: [
      { path: 'M14 0 V100 H62' }, // L: down, then right without lifting
      { path: 'M86 0 V96 C86 109 78 115 64 115' }, // J: down below the bottom line, then to the left
    ],
    words: ['LJULJAČKA'],
  },
  {
    id: 'NJ',
    kind: 'letter',
    sound: 'sound-nj',
    // Placeholder: order and direction have no source yet.
    strokes: [
      { path: 'M-8 0 V100' }, // N: the left side, down
      { path: 'M-8 0 L52 100' }, // from the same start, down to the right
      { path: 'M52 0 V100' }, // then the right side, down
      { path: 'M106 0 V96 C106 109 98 115 84 115' }, // J: down below the bottom line, then to the left
    ],
    words: ['NJUŠKA'],
  },
  {
    id: 'DŽ',
    kind: 'letter',
    sound: 'sound-dzh',
    // Placeholder: order and direction have no source yet.
    strokes: [
      { path: 'M-24 0 V100' }, // D: the stem, down
      { path: 'M-24 0 H0 C28 0 44 20 44 50 C44 80 28 100 0 100 H-24' }, // from the same start, the bowl
      { path: 'M66 0 H121 L64 100 H122' }, // Ž: the top bar, slanted down to the left, the bottom bar
      { path: 'M80 -17 L94 -4 L108 -17' }, // then the mark, down and up again
    ],
    words: ['DŽEP'],
  },
];
