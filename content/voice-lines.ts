// What Timo says, by line ID. The owner checks these texts.
// IDs are plain a-z, 0-9 and '-', because recording folders are named after them
// (see src/voice/recordings.ts).
export const voiceLines: Record<string, string> = {
  // Start of each step
  'step-watch': 'Gledaj kako ja pišem!',
  'step-trace': 'Kreni od žute točke!',
  'step-help': 'Sad s manje pomoći!',
  'step-alone': 'Sad sasvim sam!',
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
  'letter-done': 'Uspio si!',

  // Sounds, not letter names. A letter's or digit's `sound` is one of these IDs.
  'sound-i': 'Iii',
  'sound-t': 'Ttt',
  'sound-o': 'Ooo',
};
