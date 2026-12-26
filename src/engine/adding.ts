import type { Progress } from '../types';
import { NUMBER_STAGES } from './session';
import { afterRight, pickTasks, stepOf, type Steps } from './steps';

// The rules of the game "Stroj za zbrajanje" are described under "Numbers" in docs/ARCHITECTURE.md.

export type Sum = { first: number; second: number };

/** The sums that are new in each step. Above 10 there are two: at first only 10 + something. */
const STEPS: Steps<Sum> = [
  (sum) => resultOf(sum) <= 5,
  (sum) => resultOf(sum) > 5 && resultOf(sum) <= 10,
  ({ first }) => first === 10,
  (sum) => resultOf(sum) > 10,
];

export const resultOf = ({ first, second }: Sum) => first + second;

export function addingOpen({ numbers }: Progress): boolean {
  return NUMBER_STAGES[0].every((value) => numbers.includes(value));
}

/** Whether the first step is over: six right sums. */
export function firstStepOver({ addingRight = 0 }: Progress): boolean {
  return stepOf(STEPS, addingRight) > 0;
}

/** Progress.addingRight after one more right sum. */
export function afterRightSum(right: number, sum: Sum): number {
  return afterRight(STEPS, right, sum);
}

/** The sums of one game, the easier one first. `done` are the finished numbers. */
export function pickSums(done: number[], right: number, random = Math.random): Sum[] {
  return pickTasks(STEPS, right, sumsOf(done), isSame, random);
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
