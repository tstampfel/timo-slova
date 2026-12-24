import { numbers } from '../../content/numbers';
import { pickNumbers } from '../engine/session';
import type { Progress } from '../types';

/** The places on the map, from docs/design/BrojeviKarta.dc.html. */
export const ROWS = [[1, 2, 3, 4, 5], [6, 7, 8, 9, 10], [0]];

/** Next is yellow. Later numbers can be seen but not opened. */
export type NumberStatus = 'done' | 'next' | 'later';

export type NumbersMap = {
  first: number; // starts the next session; Timo shows it
  status: (value: number) => NumberStatus;
};

/** As on the letters map, a hard number is next again, and nothing is next when all are done. */
export function numbersMap(progress: Progress): NumbersMap {
  const done = [...progress.numbers];
  const [first] = pickNumbers(progress, numbers);
  const allDone = numbers.every(({ value }) => done.includes(value));
  return {
    first,
    status: (value) => {
      if (value === first && !allDone) return 'next';
      return done.includes(value) ? 'done' : 'later';
    },
  };
}
