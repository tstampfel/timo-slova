import type { NamedRobot } from '../../content/robots';
import type { Glyph, Progress, Word } from '../types';
import { listenWriteOpen } from './listenWrite';
import { isDone, LETTER_ORDER, LETTER_WORLDS, madeWords } from './session';

// The rules of the game "Čarobna vrata" are described under "Learning loop" in
// docs/ARCHITECTURE.md. Its letters are those of "Slušaj i napiši": see pickLettersToWrite.

const UNLOCKED_BY = 6; // finished letters
const FEWEST = 2; // surprises, so that the same one never comes twice in a row

/** Also closed when Timo can say fewer than three of the finished letters. */
export function magicDoorOpen(
  progress: Progress,
  letters: Glyph[],
  canSay: (sound: string) => boolean,
): boolean {
  const finished = LETTER_ORDER.filter((id) => isDone(progress, id));
  return finished.length >= UNLOCKED_BY && listenWriteOpen(progress, letters, canSay);
}

/**
 * What may come out of the door: the finished words, never the private one, and the robots that are
 * awake, by their names. The door should not give away a robot, so only if these are too few come
 * the complete ones that still sleep, and only then all with a finished letter. 6 letters are never
 * of one world only. `robots` are in the order of the worlds.
 */
export function doorSurprises(progress: Progress, words: Word[], robots: NamedRobot[]): Word[] {
  const { robotParts = [], robotsAwake = [] } = progress;
  const made = madeWords(progress, words).filter(({ id }) => id !== 'private');
  const friends = [
    robots.filter(({ world }) => robotsAwake.includes(world)),
    robots.filter((_, i) => LETTER_WORLDS[i].every((id) => robotParts.includes(id))),
    robots.filter((_, i) => LETTER_WORLDS[i].some((id) => isDone(progress, id))),
  ];
  const found = new Set(made);
  for (const [i, more] of friends.entries()) {
    if (i === 0 || found.size < FEWEST) for (const { name } of more) found.add(name);
  }
  return [...found];
}

/** `last` is the ID of the one that came out before. */
export function pickSurprise(surprises: Word[], last?: string, random = Math.random): Word {
  const others = surprises.filter(({ id }) => id !== last);
  return others[Math.floor(random() * others.length)];
}
