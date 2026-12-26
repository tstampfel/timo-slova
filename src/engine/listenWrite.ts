import type { Glyph, Progress } from '../types';
import { history, isDone } from './session';

// The rules of the game "Slušaj i napiši" are described under "Learning loop" in
// docs/ARCHITECTURE.md.

const UNLOCKED_BY = 5; // finished letters
const ROUNDS = 3;

type CanSay = (sound: string) => boolean;

/** Also closed when Timo can say fewer than three of the finished letters. */
export function listenWriteOpen(progress: Progress, letters: Glyph[], canSay: CanSay): boolean {
  const finished = letters.filter(({ id }) => isDone(progress, id));
  return finished.length >= UNLOCKED_BY && finished.filter((l) => canSay(l.sound)).length >= ROUNDS;
}

/** The letters of one game: all different, all finished, hard ones first. */
export function pickLettersToWrite(
  progress: Progress,
  letters: Glyph[],
  canSay: CanSay,
  random = Math.random,
  count = ROUNDS,
): Glyph[] {
  let left = letters.filter(({ id, sound }) => isDone(progress, id) && canSay(sound));
  const rounds: Glyph[] = [];
  while (rounds.length < count && left.length > 0) {
    const hard = left.filter(({ id }) => history(progress, [id]).hard);
    const from = hard.length > 0 ? hard : left;
    const letter = from[Math.floor(random() * from.length)];
    rounds.push(letter);
    left = left.filter((one) => one !== letter);
  }
  return rounds;
}
