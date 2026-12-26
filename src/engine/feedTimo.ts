import type { Progress } from '../types';
import { shuffled } from './steps';

// The rules of the game "Nahrani Timu" are described under "Numbers" in docs/ARCHITECTURE.md.

const UNLOCKED_BY = [1, 2, 3];
const MOST = 10; // so many cogs, and 3 more, fit into the box with room for a finger
const ROUNDS = 3;
const EXTRA = 3;
const GLOW_AFTER = 2; // misses
const RIGHT_WITH_CIRCLES = 3;

export type FeedRound = { value: number };

export type FeedGame = {
  rounds: FeedRound[];
  at: number; // the round that is played
  right: number; // rounds without a miss before this one, over all games
  given: number[]; // the cogs that he has eaten or that fly to him, in the order of the taps
  misses: number; // in this round
  short: boolean; // "Gotovo" came too early, and nothing was given since then
  // After too many he laughs, the extra ones fly back, and he counts the others.
  stage: 'give' | 'laugh' | 'back' | 'count' | 'fed';
  lit: number; // how far he has counted again
  reminded: boolean; // he has said once more what to do
  say: string[]; // voice line IDs; a new list is said, also when it has the same lines
};

export function feedOpen({ numbers }: Progress): boolean {
  return UNLOCKED_BY.every((value) => numbers.includes(value));
}

/** The rounds of one game, all with different numbers. `done` are the finished numbers. */
export function feedRounds(done: number[], random = Math.random): FeedRound[] {
  const possible = done.filter((value) => value >= 1 && value <= MOST);
  return shuffled(possible, random)
    .slice(0, ROUNDS)
    .map((value) => ({ value }));
}

export const cogsInBox = ({ value }: FeedRound) => value + EXTRA;

/** The saved count after one more round without a miss. */
export const afterRightRound = (right: number) => Math.min(right + 1, RIGHT_WITH_CIRCLES);

const valueNow = ({ rounds, at }: FeedGame) => rounds[at].value;
const ask = (value: number) => [`feed-${value}`];

export function startFeeding(rounds: FeedRound[], right: number, at = 0): FeedGame {
  return {
    ...{ rounds, at, right, given: [], misses: 0, short: false },
    ...{ stage: 'give', lit: 0, reminded: false, say: ask(rounds[at].value) },
  };
}

/** The child has tapped a cog. */
export function giveCog(game: FeedGame, cog: number): FeedGame {
  const { stage, given, rounds, at } = game;
  const inBox = cog >= 0 && cog < cogsInBox(rounds[at]) && !given.includes(cog);
  if (stage !== 'give' || !inBox) return game;
  const now = [...given, cog];
  return { ...game, given: now, short: false, reminded: false, say: [`number-${now.length}`] };
}

/** Whether "Gotovo" is there. After too few it comes back with the next cog. */
export const mayFinish = ({ stage, given, short }: FeedGame) =>
  stage === 'give' && given.length > 0 && !short;

/** The child has tapped "Gotovo". */
export function finishFeeding(game: FeedGame): FeedGame {
  if (!mayFinish(game)) return game;
  const missing = valueNow(game) - game.given.length;
  if (missing === 0) return fed(game);
  const missed = { ...game, misses: game.misses + 1, reminded: false };
  if (missing > 0) return { ...missed, short: true, say: ['feed-hungry'] };
  return { ...missed, stage: 'laugh', say: ['feed-too-many'] };
}

const fed = (game: FeedGame): FeedGame => ({ ...game, stage: 'fed', say: ['hungry-yum'] });

const count = (game: FeedGame, lit: number): FeedGame => ({
  ...game,
  stage: 'count',
  lit,
  say: [`number-${lit}`],
});

const giveBack = (game: FeedGame): FeedGame => ({
  ...game,
  stage: 'back',
  given: game.given.slice(0, valueNow(game)),
  say: [],
});

/** What he says or does in this stage is over. */
export function goOnFeeding(game: FeedGame): FeedGame {
  const { stage, lit, rounds, right, at, misses } = game;
  switch (stage) {
    case 'give':
      return game;
    case 'laugh':
      return giveBack(game);
    case 'back':
      return count(game, 1);
    case 'count':
      return lit < valueNow(game) ? count(game, lit + 1) : fed(game);
    case 'fed':
      if (isLastFed(game)) return game;
      return startFeeding(rounds, misses === 0 ? afterRightRound(right) : right, at + 1);
  }
}

export const isLastFed = ({ stage, at, rounds }: FeedGame) =>
  stage === 'fed' && at === rounds.length - 1;

/** The child has done nothing for a while. */
export function remindToFeed(game: FeedGame): FeedGame {
  const { stage, reminded, given, short } = game;
  if (stage !== 'give' || reminded) return game;
  const what = short ? ['feed-hungry'] : ['feed-tap-done'];
  return { ...game, reminded: true, say: given.length === 0 ? ask(valueNow(game)) : what };
}

/** The child left the app: what was said last does not come back. */
export function leaveFeeding(game: FeedGame): FeedGame {
  switch (game.stage) {
    case 'give':
      return { ...game, reminded: false, say: ask(valueNow(game)) };
    case 'laugh':
    case 'back':
      return count(giveBack(game), 1);
    case 'count':
      return game;
    case 'fed':
      return goOnFeeding(game);
  }
}

/** The cogs that glow: as many as he still needs. */
export function glowingCogs(game: FeedGame): number[] {
  const { stage, misses, given, rounds, at } = game;
  if (stage !== 'give' || misses < GLOW_AFTER) return [];
  return Array.from({ length: cogsInBox(rounds[at]) }, (_, cog) => cog)
    .filter((cog) => !given.includes(cog))
    .slice(0, Math.max(0, valueNow(game) - given.length));
}

/** The small circles below the number. They come back while he counts again. */
export const showsCircles = ({ right, lit }: FeedGame) => right < RIGHT_WITH_CIRCLES || lit > 0;

/** How many of them are full. */
export const circlesFull = (game: FeedGame) =>
  game.lit > 0 ? game.lit : Math.min(game.given.length, valueNow(game));
