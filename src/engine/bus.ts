import type { Progress } from '../types';
import { shuffled } from './steps';
import { firstTakingStepOver, takingOpen } from './taking';

// The rules of the game "Autobus" are described under "Numbers" in docs/ARCHITECTURE.md.

/** So many are in the bus when it stops. `change` get in, or out if it is below 0. */
export type Stop = { before: number; change: number };

const STOPS = 4;
const SEATS = 10;
const CHANGES = [-3, -2, -1, 1, 2, 3];

export const afterStop = ({ before, change }: Stop) => before + change;

/** The first step of both "Stroj za zbrajanje" and "Miš i sir" is over. */
export function busOpen(progress: Progress): boolean {
  return takingOpen(progress) && firstTakingStepOver(progress);
}

/** The stops of one ride, each with the result of the one before. `done` are the finished numbers. */
export function pickRide(done: number[], random = Math.random): Stop[] {
  const canBeInside = (count: number) => count >= 1 && count <= SEATS && done.includes(count);
  const possible = done
    .flatMap((before) => CHANGES.map((change) => ({ before, change })))
    .filter((stop) => canBeInside(stop.before) && canBeInside(afterStop(stop)));
  return driveOn([], possible, random) ?? [];
}

/** The whole ride that begins with `ride`, if there is one. */
function driveOn(ride: Stop[], possible: Stop[], random: () => number): Stop[] | undefined {
  if (ride.length === STOPS) return hasBothSigns(ride) ? ride : undefined;
  const last = ride.at(-1);
  // No sum twice, or 2 + 1 and 3 − 1 could take turns.
  const next = possible.filter(
    (stop) => !last || (stop.before === afterStop(last) && !ride.includes(stop)),
  );
  for (const stop of shuffled(next, random)) {
    const whole = driveOn([...ride, stop], possible, random);
    if (whole) return whole;
  }
  return undefined;
}

const hasBothSigns = (ride: Stop[]) =>
  ride.some(({ change }) => change > 0) && ride.some(({ change }) => change < 0);
