// What Timo says, by line ID. The owner checks these texts.
// Avoid forms that only fit a boy or a girl ("Uspio si", "sam").
// IDs are plain a-z, 0-9 and '-', because recording folders are named after them
// (see src/voice/recordings.ts).
export const voiceLines: Record<string, string> = {
  // Start of each step
  'step-watch': 'Gledaj kako ja pišem!',
  'step-trace': 'Kreni od žute točke!',
  'step-help': 'Sad s manje pomoći!',
  'step-alone': 'Sad bez pomoći!',
  'your-turn': 'Sad ti!',

  // A stroke went well
  bravo: 'Bravo!',
  great: 'Odlično!',
  super: 'Super!',
  'one-more': 'Još jedna!',

  // Help after a miss
  'help-start': 'Kreni od žute točke!',
  'help-direction': 'Kreni s druge strane!',
  'help-shape': 'Skoro! Probaj još jednom.',
  'help-coverage': 'Još malo, do kraja!',
  'help-together': 'Idemo zajedno!',

  // End of a letter
  'letter-done': 'Bravo!',

  // Sounds, not letter names
  'sound-i': 'Iii',
  'sound-t': 'Ttt',
  'sound-o': 'Ooo',

  // A finished letter turns into a word
  'word-iglu': 'I kao IGLU!',
  'word-torta': 'T kao TORTA!',
  'word-oko': 'O kao OKO!',

  // Numbers
  'number-0': 'nula',
  'number-1': 'jedan',
  'number-2': 'dva',
  'number-3': 'tri',
  'number-4': 'četiri',
  'number-5': 'pet',
  'number-6': 'šest',
  'number-7': 'sedam',
  'number-8': 'osam',
  'number-9': 'devet',
  'number-10': 'deset',
};
