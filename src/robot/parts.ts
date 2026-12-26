import { isDone } from '../engine/session';
import type { World } from '../map/lettersMap';
import type { Progress } from '../types';

// The robot friend of a world: every finished letter of the world brings the next part.

export type PartName =
  'legs' | 'body' | 'arms' | 'head' | 'antenna' | 'bodyWithLegs' | 'headWithAntenna';

const PARTS: Record<number, PartName[]> = {
  3: ['bodyWithLegs', 'arms', 'headWithAntenna'],
  4: ['legs', 'body', 'arms', 'headWithAntenna'],
  5: ['legs', 'body', 'arms', 'head', 'antenna'],
};

/** All parts of the robot of a world, in the order they come. */
export function partsOf(world: World): PartName[] {
  return PARTS[world.letters.length];
}

/** The parts the child has put on it. Only their number counts, so the robot never has a gap. */
export function partsOn(world: World, { robotParts = [] }: Progress): PartName[] {
  const count = world.letters.filter((letter) => robotParts.includes(letter)).length;
  return partsOf(world).slice(0, count);
}

/** Every part is on it. */
export function isComplete(world: World, progress: Progress): boolean {
  return partsOn(world, progress).length === partsOf(world).length;
}

/** It has every part and has not danced yet. */
export function isAsleep(world: World, progress: Progress): boolean {
  return isComplete(world, progress) && !progress.robotsAwake?.includes(world.name);
}

/** The finished letters whose part still waits to be put on. */
export function waitingLetters(world: World, progress: Progress): string[] {
  return world.letters.filter(
    (letter) => isDone(progress, letter) && !progress.robotParts?.includes(letter),
  );
}
