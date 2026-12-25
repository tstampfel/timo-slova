import type { Progress } from '../types';

// The rules of the game "Koliko ih je?" are described under "Numbers" in docs/ARCHITECTURE.md.

const UNLOCKED_BY = [1, 2, 3, 4, 5];
const PLAYED = [...UNLOCKED_BY, 6, 7, 8, 9]; // 10 needs two digits on the card
const ROUNDS = 3;

export function howManyOpen({ numbers }: Progress): boolean {
  return UNLOCKED_BY.every((value) => numbers.includes(value));
}

/** The numbers of one game, all different. `done` are the finished numbers. */
export function pickRounds(done: number[], random = Math.random): number[] {
  const left = PLAYED.filter((value) => done.includes(value));
  const rounds: number[] = [];
  while (rounds.length < ROUNDS && left.length > 0) {
    rounds.push(...left.splice(Math.floor(random() * left.length), 1));
  }
  return rounds;
}
