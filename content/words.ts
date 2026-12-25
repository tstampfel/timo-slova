import type { Word } from '../src/types';
import { privateGlyphs } from './privateGlyphs';

// The magic words, in the order the child gets them. A word whose letters are finished earlier comes
// earlier. `sound` is the whole word, said when its letters have been sounded out. The line before
// writing has the same ID with '-start'. The scenes are in src/word/scenes.ts.
export const words: Word[] = [
  { id: 'TATA', glyphs: ['T', 'A', 'T', 'A'], sound: 'magic-tata' },
  { id: 'MAMA', glyphs: ['M', 'A', 'M', 'A'], sound: 'magic-mama' },
  { id: 'TIMO', glyphs: ['T', 'I', 'M', 'O'], sound: 'magic-timo' },
  { id: 'ATOM', glyphs: ['A', 'T', 'O', 'M'], sound: 'magic-atom' },
  // The ID is saved with the progress, so it does not tell the word.
  ...(privateGlyphs ? [{ id: 'private', glyphs: privateGlyphs, sound: 'magic-private' }] : []),
  { id: 'AUTO', glyphs: ['A', 'U', 'T', 'O'], sound: 'magic-auto' },
  { id: 'SLON', glyphs: ['S', 'L', 'O', 'N'], sound: 'magic-slon' },
  { id: 'LAV', glyphs: ['L', 'A', 'V'], sound: 'magic-lav' },
  { id: 'AVION', glyphs: ['A', 'V', 'I', 'O', 'N'], sound: 'magic-avion' },
  { id: 'KIT', glyphs: ['K', 'I', 'T'], sound: 'magic-kit' },
  { id: 'VUK', glyphs: ['V', 'U', 'K'], sound: 'magic-vuk' },
  { id: 'VLAK', glyphs: ['V', 'L', 'A', 'K'], sound: 'magic-vlak' },
];
