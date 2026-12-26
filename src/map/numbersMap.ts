import { numbers } from '../../content/numbers';
import { checkedGlyphs } from '../../content/stroke-order';
import { offeredNumbers, pickNumbers } from '../engine/session';
import type { Progress } from '../types';
import type { Step } from './useShow';

/** The places on the map, from docs/design/BrojeviKarta.dc.html. */
export const ROWS = [[1, 2, 3, 4, 5], [6, 7, 8, 9, 10], [0]];

/** The second page, open after 10. */
export const PAGES = [
  ROWS,
  [
    [11, 12, 13, 14, 15],
    [16, 17, 18, 19, 20],
  ],
];
export const pageOf = (value: number) => PAGES.findIndex((rows) => rows.flat().includes(value));

/** Next is yellow. Later numbers can be seen but not opened. */
export type NumberStatus = 'done' | 'next' | 'later';

export type NumbersMap = {
  session: number[]; // the numbers of the next session; Timo shows the first one
  yellow?: number; // that first number, or nothing when no new number is left to offer
  done: number[];
  status: (value: number) => NumberStatus;
  machine: boolean; // Timo's machine is open
  pages: number; // how many can be seen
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
    machine: done.includes(10), // it stays, also when 10 is hard again
    pages: done.includes(10) || done.some((value) => pageOf(value) === 1) ? 2 : 1,
    status: (value) => {
      if (value === yellow) return 'next';
      return done.includes(value) ? 'done' : 'later';
    },
  };
}

/** As lettersShow. This map has no path. If the next number is on the other page, that opens at 'pop'. */
export function numbersShow({ finished, yellow }: NumbersMap): Step[] {
  if (finished === undefined) return [];
  return yellow === undefined ? ['open', 'bounce'] : ['open', 'bounce', 'pop', 'hop'];
}
