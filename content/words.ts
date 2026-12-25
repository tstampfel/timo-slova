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
  { id: 'MAMUT', glyphs: ['M', 'A', 'M', 'U', 'T'], sound: 'magic-mamut' },
  { id: 'SAT', glyphs: ['S', 'A', 'T'], sound: 'magic-sat' },
  { id: 'LIST', glyphs: ['L', 'I', 'S', 'T'], sound: 'magic-list' },
  { id: 'SLON', glyphs: ['S', 'L', 'O', 'N'], sound: 'magic-slon' },
  { id: 'LAV', glyphs: ['L', 'A', 'V'], sound: 'magic-lav' },
  { id: 'AVION', glyphs: ['A', 'V', 'I', 'O', 'N'], sound: 'magic-avion' },
  { id: 'KIT', glyphs: ['K', 'I', 'T'], sound: 'magic-kit' },
  { id: 'VUK', glyphs: ['V', 'U', 'K'], sound: 'magic-vuk' },
  { id: 'VLAK', glyphs: ['V', 'L', 'A', 'K'], sound: 'magic-vlak' },
  { id: 'JAJE', glyphs: ['J', 'A', 'J', 'E'], sound: 'magic-jaje' },
  { id: 'KRAVA', glyphs: ['K', 'R', 'A', 'V', 'A'], sound: 'magic-krava' },
  { id: 'PAS', glyphs: ['P', 'A', 'S'], sound: 'magic-pas' },
  { id: 'MEDO', glyphs: ['M', 'E', 'D', 'O'], sound: 'magic-medo' },
  { id: 'RIBA', glyphs: ['R', 'I', 'B', 'A'], sound: 'magic-riba' },
  { id: 'ROBOT', glyphs: ['R', 'O', 'B', 'O', 'T'], sound: 'magic-robot' },
  { id: 'GOL', glyphs: ['G', 'O', 'L'], sound: 'magic-gol' },
  { id: 'ZEC', glyphs: ['Z', 'E', 'C'], sound: 'magic-zec' },
  { id: 'OVCA', glyphs: ['O', 'V', 'C', 'A'], sound: 'magic-ovca' },
  { id: 'MUHA', glyphs: ['M', 'U', 'H', 'A'], sound: 'magic-muha' },
  { id: 'FEN', glyphs: ['F', 'E', 'N'], sound: 'magic-fen' },
  { id: 'MAČAK', glyphs: ['M', 'A', 'Č', 'A', 'K'], sound: 'magic-macak' },
  { id: 'VOĆE', glyphs: ['V', 'O', 'Ć', 'E'], sound: 'magic-voce' },
  { id: 'MIŠ', glyphs: ['M', 'I', 'Š'], sound: 'magic-mis' },
  { id: 'PUŽ', glyphs: ['P', 'U', 'Ž'], sound: 'magic-puz' },
  { id: 'ANĐEO', glyphs: ['A', 'N', 'Đ', 'E', 'O'], sound: 'magic-andeo' },
  { id: 'KRALJ', glyphs: ['K', 'R', 'A', 'LJ'], sound: 'magic-kralj' },
  { id: 'KONJ', glyphs: ['K', 'O', 'NJ'], sound: 'magic-konj' },
  { id: 'DŽIP', glyphs: ['DŽ', 'I', 'P'], sound: 'magic-dzip' },
];
