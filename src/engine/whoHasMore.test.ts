import { freshProgress } from '../storage/progress';
import {
  type Answer,
  answerOf,
  countedIn,
  endsGroup,
  type MoreEvent,
  type MoreGame,
  type MoreRound,
  nextMore,
  offersSame,
  pickMoreRounds,
  saysNumber,
  showsAnswer,
  startMore,
  whoHasMoreOpen,
} from './whoHasMore';

jest.mock('@react-native-async-storage/async-storage', () => ({}));

const from1 = (last: number) => Array.from({ length: last }, (_, i) => i + 1);
const games = (done: number[]) => Array.from({ length: 500 }, () => pickMoreRounds(done));
const apart = ({ left, right }: MoreRound) => Math.abs(left - right);

const ROUNDS: MoreRound[] = [
  { left: 5, right: 2, ask: 'more' },
  { left: 1, right: 4, ask: 'more' },
  { left: 5, right: 1, ask: 'less' },
  { left: 3, right: 3, ask: 'more' },
  { left: 4, right: 5, ask: 'more' },
];
const play = (game: MoreGame, ...events: MoreEvent[]) => events.reduce(nextMore, game);
const said: MoreEvent = { type: 'said' };
const tap = (answer: Answer): MoreEvent => ({ type: 'tap', answer });
/** All balls of the round are counted. */
const count = (game: MoreGame) => {
  const { left, right } = game.rounds[game.at];
  return play(game, ...from1(left + right).map((): MoreEvent => ({ type: 'counted' })));
};
/** The round `at`, with its question heard. */
const asked = (at = 0): MoreGame => play({ ...startMore(ROUNDS), at }, said);

test('it opens when 1 to 5 are finished', () => {
  const open = (numbers: number[]) => whoHasMoreOpen({ ...freshProgress(), numbers });
  expect(open(from1(4))).toBe(false);
  expect(open([1, 2, 3, 5, 6])).toBe(false);
  expect(open(from1(5))).toBe(true);
});

test.each([
  ['5 numbers', from1(5)],
  ['10 numbers', from1(10)],
  ['20 numbers and 0', [...from1(20), 0]],
  ['a gap', [1, 2, 3, 4, 5, 7, 8]],
])('%s: five rounds, first with a clear difference and then with one ball or none', (_, done) => {
  for (const rounds of games(done)) {
    expect(rounds).toHaveLength(5);
    expect(rounds.slice(0, 3).every((round) => apart(round) >= 3)).toBe(true);
    expect(rounds.slice(3).every((round) => apart(round) <= 1)).toBe(true);
    for (const { left, right } of rounds) {
      for (const amount of [left, right]) {
        expect(done).toContain(amount);
        expect(amount).toBeGreaterThanOrEqual(1);
        expect(amount).toBeLessThanOrEqual(10);
      }
    }
    const pairs = rounds.map(({ left, right }) => [left, right].sort().join());
    expect(new Set(pairs).size).toBe(5);
  }
});

test('every third round asks for less', () => {
  for (const rounds of games(from1(10))) {
    expect(rounds.map(({ ask }) => ask)).toEqual(['more', 'more', 'less', 'more', 'more']);
  }
});

test('at most one round is equal, and only where the button "Isto" is there', () => {
  const equal = games(from1(10)).map((rounds) =>
    rounds.flatMap((round, at) => (apart(round) === 0 ? [at] : [])),
  );
  for (const at of equal) {
    expect(at.length).toBeLessThanOrEqual(1);
    expect(at.every(offersSame)).toBe(true);
  }
  // Some games have none, so the button does not give it away.
  expect(new Set(equal.map(String))).toEqual(new Set(['', '3', '4']));
  expect([0, 1, 2, 3, 4].map(offersSame)).toEqual([false, false, false, true, true]);
});

test('the bigger group is on both sides over time', () => {
  const first = games(from1(5)).map(([round]) => answerOf(round));
  expect(new Set(first)).toEqual(new Set(['left', 'right']));
});

test('the answer follows the question, and "Isto" is right only when it is equal', () => {
  expect(ROUNDS.map(answerOf)).toEqual(['left', 'right', 'right', 'same', 'right']);
  expect(answerOf({ left: 3, right: 3, ask: 'less' })).toBe('same');
  expect(play(asked(4), tap('same')).misses).toBe(1);
  expect(play(asked(3), tap('same')).misses).toBe(0);
  expect(play(asked(3), tap('left')).misses).toBe(1);
});

test('Timo asks for more or less, and tells about "Isto" when it is there', () => {
  const lines = ROUNDS.map((_, at) => play(asked(at), { type: 'repeat' }).say);
  expect(lines).toEqual([
    ['who-more'],
    ['who-more'],
    ['who-less'],
    ['who-more', 'who-same'],
    ['who-more', 'who-same'],
  ]);
});

test('a tap before the question was heard does nothing, nor one on "Isto" without the button', () => {
  const game = startMore(ROUNDS);
  expect(play(game, tap('left'))).toBe(game);
  expect(play(asked(), tap('same'))).toEqual(asked());
});

test('both groups are counted one after the other, and each number stays', () => {
  let game = play(asked(), tap('left'));
  const heard: (number | undefined)[] = [];
  while (game.phase === 'count') {
    heard.push(saysNumber(game));
    game = play(game, { type: 'counted' });
  }
  expect(heard).toEqual([1, 2, 3, 4, 5, 1, 2]);
  expect(game).toMatchObject({ phase: 'praise', say: ['bravo'] });
  expect(countedIn(game)).toEqual({ left: 5, right: 2 });
});

test('the left group is counted first, and each one ends with a pause', () => {
  const at = (lit: number): MoreGame => ({ ...asked(), phase: 'count', lit });
  expect([0, 4, 5, 6, 7].map((lit) => countedIn(at(lit)))).toEqual([
    { left: 0, right: 0 },
    { left: 4, right: 0 },
    { left: 5, right: 0 },
    { left: 5, right: 1 },
    { left: 5, right: 2 },
  ]);
  expect(from1(7).filter((lit) => endsGroup(at(lit)))).toEqual([5, 7]);
});

test('a wrong tap counts too, then the child chooses again and needs no second counting', () => {
  const missed = count(play(asked(), tap('right')));
  expect(missed).toMatchObject({ phase: 'ask', misses: 1, say: ['help-shape', 'who-more'] });
  expect(play(missed, tap('left'))).toBe(missed); // not before that was heard
  expect(play(missed, said, tap('left'))).toMatchObject({ phase: 'praise', say: ['bravo'] });
});

test('after the second miss the answer shows, and only when both are counted', () => {
  const once = play(count(play(asked(), tap('right'))), said);
  expect(showsAnswer(once, 'left')).toBe(false);
  const twice = play(once, tap('right'));
  expect(showsAnswer(twice, 'left')).toBe(false);
  expect(showsAnswer(count(twice), 'left')).toBe(true);
  expect(showsAnswer(count(twice), 'right')).toBe(false);
});

test('a double tap is one tap, also when it is wrong', () => {
  expect(play(asked(), tap('right'), tap('right'), tap('left'))).toEqual(
    play(asked(), tap('right')),
  );
});

test('after a right answer a tap on a group or on Timo ends the counting', () => {
  const counting = play(asked(), tap('left'), { type: 'counted' });
  const whole = count(play(asked(), tap('left')));
  for (const event of [tap('left'), tap('right'), { type: 'shorten' } as const]) {
    expect(play(counting, event)).toEqual(whole); // the same as after all the balls
    expect(play(counting, event, event)).toEqual(whole);
  }
  expect(play(counting, tap('same'))).toBe(counting);
  const next = play(whole, said, said, tap('right'), tap('right'));
  expect(next).toMatchObject({ at: 1, phase: 'count', lit: 1 }); // counted from the start again
});

test('the second tap of a double tap on the answer does not end the counting', () => {
  const first = play(asked(), tap('left'));
  expect(play(first, tap('left'), { type: 'shorten' })).toBe(first);
});

test('after a wrong answer the counting is not shortened', () => {
  const counting = play(asked(), tap('right'), { type: 'counted' }, { type: 'counted' });
  expect(play(counting, tap('left'), tap('right'), { type: 'shorten' })).toBe(counting);
});

test('the speaker asks again, but not while Timo speaks', () => {
  const again = play(asked(), { type: 'repeat' });
  expect(again).toMatchObject({ say: ['who-more'], open: true });
  expect(play(again, { type: 'repeat' })).toBe(again);
  expect(play(again, tap('left')).phase).toBe('count'); // the groups stay open
});

test('he asks once more by himself, once in a round', () => {
  const reminded = play(asked(), { type: 'remind' });
  expect(reminded).toMatchObject({ say: ['who-more'], reminded: true });
  expect(play(reminded, said, { type: 'remind' })).toEqual(play(reminded, said));
});

test('after the praise the next round comes, and after the last one the end', () => {
  const next = play(count(play(asked(), tap('left'))), said);
  expect(next).toEqual({ ...startMore(ROUNDS), at: 1 });
  const end = play(count(play(asked(4), tap('right'))), said);
  expect(end).toMatchObject({ phase: 'end', at: 4, say: [] });
  expect(play(end, tap('left'), said)).toBe(end);
});

test('a new game starts only at the end', () => {
  const again: MoreEvent = { type: 'start', rounds: [...ROUNDS].reverse() };
  expect(play(asked(), again)).toEqual(asked());
  const end = play(count(play(asked(4), tap('right'))), said);
  expect(play(end, again)).toEqual(startMore(again.rounds));
});

test('after the background nothing old comes back', () => {
  const left: MoreEvent = { type: 'left' };
  const missed = count(play(asked(), tap('right')));
  expect(play(missed, left)).toMatchObject({ say: ['who-more'], open: false, misses: 1 });
  expect(play(asked(), left)).toMatchObject({ say: ['who-more'], open: true });
  const counting = play(asked(), tap('left'), { type: 'counted' });
  expect(play(counting, left)).toBe(counting); // he goes on with the ball he was at
  expect(play(count(play(asked(), tap('left'))), left).at).toBe(1);
  expect(play(count(play(asked(4), tap('right'))), left).phase).toBe('end');
});
