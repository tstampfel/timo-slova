import type { Progress } from '../types';
import type { MissingRow } from './whichMissing';

// The rules of the game "Vlak do 20" are described under "Numbers" in docs/ARCHITECTURE.md.

/** The numbers on the wagons from left to right, and the one that the child writes. */
export type Train = MissingRow;

const FEWEST = 10;
const WAGONS = 6;
const NEAR_THE_END = [4, 5]; // places of the gap, counted from 0
const ANYWHERE = [0, 1, 2, 3, 4, 5];
const GAPS = [NEAR_THE_END, NEAR_THE_END, ANYWHERE, ANYWHERE]; // one for each train

/** The last finished number from 1 on, without a gap before it. */
function lastInRow(numbers: number[]): number {
  let last = 0;
  while (numbers.includes(last + 1)) last++;
  return last;
}

export function numberTrainOpen({ numbers }: Progress): boolean {
  return lastInRow(numbers) >= FEWEST;
}

/** The trains of one game, each with another number missing. The last one runs backwards. */
export function pickTrains(numbers: number[], random = Math.random): Train[] {
  const starts = Array.from({ length: lastInRow(numbers) - WAGONS + 1 }, (_, i) => i + 1);
  const trains: Train[] = [];
  for (const [i, gaps] of GAPS.entries()) {
    const backwards = i === GAPS.length - 1;
    const possible = starts
      .flatMap((first) => {
        const row = Array.from({ length: WAGONS }, (_, wagon) => first + wagon);
        if (backwards) row.reverse();
        return gaps.map((gap) => ({ row, missing: row[gap] }));
      })
      .filter(({ missing }) => trains.every((train) => train.missing !== missing));
    trains.push(possible[Math.floor(random() * possible.length)]);
  }
  return trains;
}
