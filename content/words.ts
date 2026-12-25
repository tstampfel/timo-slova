import type { Word } from '../src/types';

// The magic words, in the order the child gets them. `sound` is the whole word, said when its
// letters have been sounded out. The line before writing has the same ID with '-start'. The scenes
// are in src/word/scenes.ts.
export const words: Word[] = [
  { id: 'TATA', glyphs: ['T', 'A', 'T', 'A'], sound: 'magic-tata' },
  { id: 'MAMA', glyphs: ['M', 'A', 'M', 'A'], sound: 'magic-mama' },
  { id: 'TIMO', glyphs: ['T', 'I', 'M', 'O'], sound: 'magic-timo' },
  { id: 'ATOM', glyphs: ['A', 'T', 'O', 'M'], sound: 'magic-atom' },
];
