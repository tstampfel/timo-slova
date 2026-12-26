import type { Progress } from '../types';
import { NUMBER_STAGES } from './session';

// The rules of the game "Stroj za zbrajanje" are described under "Numbers" in docs/ARCHITECTURE.md.

export type Sum = { first: number; second: number };

const SUMS = 4;
const OF_THE_STEP = 3; // the other one is easier
const RIGHT_FOR_NEXT = 6;

/** The sums that are new in each step. Above 10 there are two: at first only 10 + something. */
const STEPS: ((sum: Sum) => boolean)[] = [
  (sum) => resultOf(sum) <= 5,
  (sum) => resultOf(sum) > 5 && resultOf(sum) <= 10,
  ({ first }) => first === 10,
  (sum) => resultOf(sum) > 10,
];

export const resultOf = ({ first, second }: Sum) => first + second;

export function addingOpen({ numbers }: Progress): boolean {
  return NUMBER_STAGES[0].every((value) => numbers.includes(value));
}

/** `right` is Progress.addingRight: 6 for each step that is over. */
function stepOf(right: number): number {
  return Math.min(Math.floor(right / RIGHT_FOR_NEXT), STEPS.length - 1);
}

/** Progress.addingRight after one more right sum. Only a new sum of the step brings the next one. */
export function afterRightSum(right: number, sum: Sum): number {
  const step = stepOf(right);
  return step < STEPS.length - 1 && STEPS[step](sum) ? right + 1 : right;
}

/** The sums of one game, the easier one first. `done` are the finished numbers. */
export function pickSums(done: number[], right: number, random = Math.random): Sum[] {
  const step = stepOf(right);
  const all = shuffled(sumsOf(done), random);
  const fresh = all.filter(STEPS[step]);
  // From the step before, and only if these are too few, from the ones before it.
  const easier = STEPS.slice(0, step)
    .reverse()
    .flatMap((isIn) => all.filter((sum) => isIn(sum) && !STEPS[step](sum)));
  const picked: Sum[] = [];
  const add = (from: Sum[], upTo: number) => {
    for (const sum of from) {
      if (picked.length < upTo && !picked.some((one) => isSame(one, sum))) picked.push(sum);
    }
  };
  add(fresh, OF_THE_STEP);
  add(easier, SUMS);
  add(fresh, SUMS); // there may be nothing easier
  return picked.reverse();
}

/** 2 + 3 and 3 + 2 are the same for the child. */
const isSame = (a: Sum, b: Sum) =>
  (a.first === b.first && a.second === b.second) || (a.first === b.second && a.second === b.first);

/** Every sum of finished numbers with a finished result, without 0. */
function sumsOf(done: number[]): Sum[] {
  const values = done.filter((value) => value > 0);
  return values.flatMap((first) =>
    values.map((second) => ({ first, second })).filter((sum) => done.includes(resultOf(sum))),
  );
}

function shuffled<T>(list: T[], random: () => number): T[] {
  const left = [...list];
  return list.map(() => left.splice(Math.floor(random() * left.length), 1)[0]);
}
