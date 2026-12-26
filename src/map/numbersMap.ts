import { numbers } from '../../content/numbers';
import { checkedGlyphs } from '../../content/stroke-order';
import { howManyOpen } from '../engine/howMany';
import { offeredNumbers, pickNumbers } from '../engine/session';
import { whichMissingOpen } from '../engine/whichMissing';
import type { Progress } from '../types';
import type { Step } from './useShow';

/** The places on the map, from docs/design/BrojeviKarta.dc.html. */
export const ROWS = [[1, 2, 3, 4, 5], [6, 7, 8, 9, 10], [0]];

/** Next is yellow. Later numbers can be seen but not opened. */
export type NumberStatus = 'done' | 'next' | 'later';

export type NumbersMap = {
  session: number[]; // the numbers of the next session; Timo shows the first one
  yellow?: number; // that first number, or nothing when no new number is left to offer
  done: number[];
  status: (value: number) => NumberStatus;
  howMany: boolean; // the game "Koliko ih je?" has its card
  whichMissing: boolean; // and so has "Koji nedostaje?"
  machine: boolean; // Timo's machine is open
  finished?: number; // new since the visit before: see useMap
};

/** As on the letters map, a hard number is next again, and nothing is next without a new one to offer. */
export function numbersMap(progress: Progress, last?: NumbersMap): NumbersMap {
  const done = [...progress.numbers];
  const offered = offeredNumbers(progress, numbers, checkedGlyphs);
  const session = pickNumbers(progress, offered);
  const allDone = offered.every(({ value }) => done.includes(value));
  const yellow = allDone ? undefined : session[0];
  return {
    session,
    yellow,
    done,
    finished: last && done.find((value) => !last.done.includes(value)),
    howMany: howManyOpen(progress),
    whichMissing: whichMissingOpen(progress),
    machine: done.includes(10), // it stays, also when 10 is hard again
    status: (value) => {
      if (value === yellow) return 'next';
      return done.includes(value) ? 'done' : 'later';
    },
  };
}

/** As lettersShow. This map has no path, and all its numbers are on one screen. */
export function numbersShow({ finished, yellow }: NumbersMap): Step[] {
  if (finished === undefined) return [];
  return yellow === undefined ? ['open', 'bounce'] : ['open', 'bounce', 'pop', 'hop'];
}
