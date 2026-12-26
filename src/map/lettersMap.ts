import { checkedGlyphs } from '../../content/stroke-order';
import { LETTER_ORDER, nextWord, offeredLetters, pickLetters } from '../engine/session';
import type { Progress, Word } from '../types';

/** The letters are those of "Letter order" in docs/ARCHITECTURE.md, the names are from the design. */
export const WORLDS = [
  { name: 'Raketa', letters: ['I', 'T', 'A', 'M', 'O'] },
  { name: 'Garaža', letters: ['E', 'U', 'S', 'L'] },
  { name: 'Šuma', letters: ['N', 'V', 'K', 'J'] },
  { name: 'Farma', letters: ['R', 'P', 'D', 'B'] },
  { name: 'Zmajevo brdo', letters: ['Z', 'G', 'C', 'H', 'F'] },
  { name: 'Selo kapa', letters: ['Č', 'Ć', 'Š', 'Ž', 'Đ'] },
  { name: 'Blizanci', letters: ['LJ', 'NJ', 'DŽ'] },
];
export type World = (typeof WORLDS)[number];

/** The world of a letter. */
export const worldOf = (letter: string) => WORLDS.find(({ letters }) => letters.includes(letter));

export type LettersMap = {
  session: string[]; // the letters of the next session; Timo stands above the first one
  yellow?: string; // that first letter, or nothing when no new letter is left to offer
  world: World; // the current world, the one of that first letter
  done: string[];
  word?: Word; // behind the star; without one there is no star
};

/** The child can look at the current world and at every world with a finished letter. */
export function isOpen(world: World, { world: current, done }: LettersMap): boolean {
  return world.name === current.name || world.letters.some((letter) => done.includes(letter));
}

/** What the map shows. `available` are the letters with stroke data. */
export function lettersMap(
  progress: Progress,
  available: string[],
  words: Word[] = [],
): LettersMap {
  const offered = offeredLetters(progress, available, checkedGlyphs);
  const session = pickLetters(progress, offered);
  const allDone = offered.every((id) => progress.glyphs[id]?.done);
  return {
    session,
    yellow: allDone ? undefined : session[0],
    world: worldOf(session[0]) ?? WORLDS[0],
    done: LETTER_ORDER.filter((id) => progress.glyphs[id]?.done),
    word: nextWord(progress, words),
  };
}
