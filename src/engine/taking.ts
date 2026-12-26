import type { Progress } from '../types';
import { addingOpen, firstStepOver } from './adding';
import { afterRight, pickTasks, stepOf, type Steps } from './steps';

// The rules of the game "Miš i sir" are described under "Numbers" in docs/ARCHITECTURE.md.

/** So many pieces of cheese are on the table, and the mouse takes some of them. */
export type Taking = { all: number; eaten: number };

/** What is new in each step. */
const STEPS: Steps<Taking> = [
  ({ all }) => all <= 5,
  ({ all }) => all > 5 && all <= 10,
  ({ all }) => all > 10,
];

export const leftOver = ({ all, eaten }: Taking) => all - eaten;

export function takingOpen(progress: Progress): boolean {
  return addingOpen(progress) && firstStepOver(progress);
}

/** Whether the first step is over: six right answers. */
export function firstTakingStepOver({ takingRight = 0 }: Progress): boolean {
  return stepOf(STEPS, takingRight) > 0;
}

/** Progress.takingRight after one more right answer. */
export function afterRightTaking(right: number, taking: Taking): number {
  return afterRight(STEPS, right, taking);
}

/** The tasks of one game, the easier one first. `done` are the finished numbers. */
export function pickTakings(done: number[], right: number, random = Math.random): Taking[] {
  return pickTasks(STEPS, right, takingsOf(done), isSame, random);
}

const isSame = (a: Taking, b: Taking) => a.all === b.all && a.eaten === b.eaten;

/** Only with finished numbers, so 0 is left only when 0 is finished. The mouse always takes some. */
function takingsOf(done: number[]): Taking[] {
  const values = done.filter((value) => value > 0);
  return values.flatMap((all) =>
    values.map((eaten) => ({ all, eaten })).filter((one) => done.includes(leftOver(one))),
  );
}
