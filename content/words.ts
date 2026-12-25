import type { Word } from '../src/types';

// The magic words, in the order the child gets them. `sound` is what Timo says when the word is
// done; the line before it has the same ID with '-start'. Its scene is in src/word/scenes.ts.
export const words: Word[] = [
  { id: 'TATA', glyphs: ['T', 'A', 'T', 'A'], sound: 'magic-tata' },
  { id: 'MAMA', glyphs: ['M', 'A', 'M', 'A'], sound: 'magic-mama' },
  { id: 'TIMO', glyphs: ['T', 'I', 'M', 'O'], sound: 'magic-timo' },
  { id: 'ATOM', glyphs: ['A', 'T', 'O', 'M'], sound: 'magic-atom' },
];
