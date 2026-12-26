import { howManyOpen } from './howMany';
import { shuffled } from './steps';

// The rules of the game "Tko ima više?" are described under "Numbers" in docs/ARCHITECTURE.md.

const MOST = 10; // balls in a group
const CLEAR_ROUNDS = 3; // the first ones, with a clear difference
const CLOSE_ROUNDS = 2; // then one ball more or less, or none
const CLEAR = 3; // balls
const LESS_EVERY = 3; // rounds
const GLOW_AFTER = 2; // misses

export type MoreRound = { left: number; right: number; ask: 'more' | 'less' };
export type Answer = 'left' | 'right' | 'same';

/** 1 to 5 are finished. */
export const whoHasMoreOpen = howManyOpen;

/** The rounds of one game, never the same two amounts twice. `done` are the finished numbers. */
export function pickMoreRounds(done: number[], random = Math.random): MoreRound[] {
  const amounts = done.filter((amount) => amount >= 1 && amount <= MOST);
  const pairs = (fits: (difference: number) => boolean) =>
    shuffled(
      amounts.flatMap((less) =>
        amounts.filter((more) => fits(more - less)).map((more) => [less, more]),
      ),
      random,
    );
  const close = pairs((difference) => difference === 1).slice(0, CLOSE_ROUNDS);
  // Each of these rounds may be the equal one, or none, so nobody can tell from the button "Isto".
  const equalAt = Math.floor(random() * (CLOSE_ROUNDS + 1));
  if (equalAt < CLOSE_ROUNDS) close[equalAt] = pairs((difference) => difference === 0)[0];
  return [...pairs((difference) => difference >= CLEAR).slice(0, CLEAR_ROUNDS), ...close].map(
    (pair, at) => {
      const [left, right] = shuffled(pair, random);
      return { left, right, ask: (at + 1) % LESS_EVERY === 0 ? 'less' : 'more' };
    },
  );
}

/** The button "Isto" is there from the first round that can be equal. */
export const offersSame = (at: number) => at >= CLEAR_ROUNDS;

export function answerOf({ left, right, ask }: MoreRound): Answer {
  if (left === right) return 'same';
  return left > right === (ask === 'more') ? 'left' : 'right';
}

export type MoreGame = {
  rounds: MoreRound[];
  at: number; // the round that is played
  phase: 'ask' | 'count' | 'praise' | 'end';
  open: boolean; // the question was heard, so the child may tap
  quiet: boolean; // Timo has said everything in `say`
  misses: number; // in this round
  picked?: Answer; // the last tap in this round
  lit: number; // the counted balls, first those on the left, with the one he is saying
  reminded: boolean; // he has asked once more by himself
  say: string[]; // voice line IDs; a new list is said, also when it has the same lines
};

export type MoreEvent =
  | { type: 'said' } // Timo has said everything, or there is no voice
  | { type: 'tap'; answer: Answer }
  | { type: 'counted' } // he has said the number of the last lit ball
  | { type: 'shorten' } // a tap on Timo: see mayShorten
  | { type: 'repeat' } // the child wants to hear the question again
  | { type: 'remind' } // the child has not tapped for a while
  | { type: 'left' } // the app went to the background
  | { type: 'start'; rounds: MoreRound[] }; // a new game

/** The line that tells what the button "Isto" is for. */
export const ABOUT_SAME = 'who-same';

/** What Timo asks in this round: voice line IDs. */
export function moreQuestion({ rounds, at }: MoreGame): string[] {
  const question = `who-${rounds[at].ask}`;
  return offersSame(at) ? [question, ABOUT_SAME] : [question];
}

export function startMore(rounds: MoreRound[], at = 0): MoreGame {
  const game: MoreGame = {
    ...{ rounds, at, phase: 'ask', open: false, quiet: false },
    ...{ misses: 0, lit: 0, reminded: false, say: [] },
  };
  return ask(game);
}

const ask = (game: MoreGame): MoreGame => ({ ...game, quiet: false, say: moreQuestion(game) });
const praise = (game: MoreGame): MoreGame => ({
  ...game,
  phase: 'praise',
  quiet: false,
  say: ['bravo'],
});

export function nextMore(game: MoreGame, event: MoreEvent): MoreGame {
  const { phase } = game;
  switch (event.type) {
    case 'said':
      if (phase === 'praise') return afterPraise(game);
      return phase === 'ask' ? { ...game, open: true, quiet: true } : game;
    case 'tap':
      // While he counts, a tap on a group is like one on Timo.
      if (phase === 'count' && event.answer !== 'same') return shorten(game);
      return phase === 'ask' && game.open ? afterTap(game, event.answer) : game;
    case 'shorten':
      return shorten(game);
    case 'counted':
      return phase === 'count' ? afterBall(game) : game;
    case 'repeat':
      return phase === 'ask' && game.quiet ? ask(game) : game;
    case 'remind':
      return mayRemind(game) ? { ...ask(game), reminded: true } : game;
    case 'left':
      if (phase === 'praise') return afterPraise(game);
      return phase === 'ask' ? ask(game) : game;
    case 'start':
      return phase === 'end' ? startMore(event.rounds) : game;
  }
}

const roundOf = ({ rounds, at }: MoreGame) => rounds[at];
const allBalls = (game: MoreGame) => roundOf(game).left + roundOf(game).right;
const isAnswer = (game: MoreGame, answer?: Answer) => answer === answerOf(roundOf(game));

function afterTap(game: MoreGame, picked: Answer): MoreGame {
  if (picked === 'same' && !offersSame(game.at)) return game;
  const right = isAnswer(game, picked);
  // After a miss both groups are counted already, and their numbers are there.
  if (right && game.misses > 0) return praise({ ...game, picked });
  const misses = right ? 0 : game.misses + 1;
  return { ...game, picked, misses, phase: 'count', lit: 1, quiet: false, say: [] };
}

function afterBall(game: MoreGame): MoreGame {
  if (game.lit < allBalls(game)) return { ...game, lit: game.lit + 1 };
  if (isAnswer(game, game.picked)) return praise(game);
  return { ...game, phase: 'ask', open: false, say: ['help-shape', ...moreQuestion(game)] };
}

/**
 * The child has found the answer and need not wait for all the balls. After a wrong tap the counting
 * is the help. Not at the first ball, so the second tap of a double tap does not end the counting.
 */
export const mayShorten = (game: MoreGame) =>
  game.phase === 'count' && game.lit > 1 && isAnswer(game, game.picked);

const shorten = (game: MoreGame) =>
  mayShorten(game) ? praise({ ...game, lit: allBalls(game) }) : game;

function afterPraise(game: MoreGame): MoreGame {
  const { rounds, at } = game;
  if (at < rounds.length - 1) return startMore(rounds, at + 1);
  return { ...game, phase: 'end', say: [] };
}

/** Once in a round, while the child may tap. */
export const mayRemind = ({ phase, quiet, reminded }: MoreGame) =>
  phase === 'ask' && quiet && !reminded;

/** The last round is won. */
export const isMoreWon = ({ rounds, at, phase }: MoreGame) =>
  at === rounds.length - 1 && (phase === 'praise' || phase === 'end');

/** This one is right: seen when it was found, and after the 2nd miss. */
export const showsAnswer = (game: MoreGame, answer: Answer) =>
  game.phase !== 'count' &&
  (game.phase !== 'ask' || game.misses >= GLOW_AFTER) &&
  isAnswer(game, answer);

/** The number that Timo says while he counts. */
export function saysNumber(game: MoreGame): number | undefined {
  if (game.phase !== 'count') return undefined;
  const { left } = roundOf(game);
  return game.lit > left ? game.lit - left : game.lit;
}

/** How many balls of each group are counted. */
export function countedIn(game: MoreGame) {
  const { left } = roundOf(game);
  return { left: Math.min(game.lit, left), right: Math.max(game.lit - left, 0) };
}

/** The last ball of a group: he waits a moment before he counts the other one. */
export const endsGroup = (game: MoreGame) =>
  game.lit === roundOf(game).left || game.lit === allBalls(game);
