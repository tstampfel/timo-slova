import { freshProgress } from '../storage/progress';
import {
  afterRightRound,
  circlesFull,
  cogsInBox,
  type FeedGame,
  feedOpen,
  feedRounds,
  finishFeeding,
  giveCog,
  glowingCogs,
  goOnFeeding,
  isLastFed,
  leaveFeeding,
  mayFinish,
  remindToFeed,
  showsCircles,
  startFeeding,
} from './feedTimo';

jest.mock('@react-native-async-storage/async-storage', () => ({}));

const from1 = (last: number) => Array.from({ length: last }, (_, i) => i + 1);
const start = (values = [5, 2, 3], right = 0) =>
  startFeeding(
    values.map((value) => ({ value })),
    right,
  );
const give = (game: FeedGame, ...cogs: number[]) => cogs.reduce(giveCog, game);
const goOn = (game: FeedGame, times: number) =>
  Array.from({ length: times }).reduce<FeedGame>(goOnFeeding, game);
/** Laughs, gives back, and counts up to the end. */
const recount = (game: FeedGame) => goOn(game, 2 + game.rounds[game.at].value);

test('it opens after 3', () => {
  const open = (numbers: number[]) => feedOpen({ ...freshProgress(), numbers });
  expect(open([])).toBe(false);
  expect(open([1, 2])).toBe(false);
  expect(open([3, 4, 5])).toBe(false);
  expect(open([1, 2, 3])).toBe(true);
  expect(open(from1(20))).toBe(true);
});

test.each([
  ['3 numbers', [1, 2, 3]],
  ['10 numbers with 0', [0, ...from1(10)]],
  ['20 numbers', [0, ...from1(20)]],
])('%s: three rounds with different finished numbers from 1 to 10', (_name, done) => {
  for (let i = 0; i < 200; i++) {
    const values = feedRounds(done).map(({ value }) => value);
    expect(new Set(values).size).toBe(3);
    for (const value of values) {
      expect(done).toContain(value);
      expect(value).toBeGreaterThanOrEqual(1);
      expect(value).toBeLessThanOrEqual(10);
    }
  }
});

test('over time every number from 1 to 10 comes', () => {
  const seen = new Set(
    Array.from({ length: 300 }, () => feedRounds(from1(20)))
      .flat()
      .map((r) => r.value),
  );
  expect([...seen].sort((a, b) => a - b)).toEqual(from1(10));
});

test('there are always 3 more in the box than needed', () => {
  for (const value of from1(10)) expect(cogsInBox({ value })).toBe(value + 3);
});

test('he asks, and counts every cog aloud', () => {
  const game = start();
  expect(game.say).toEqual(['feed-5']);
  expect(give(game, 4).say).toEqual(['number-1']);
  expect(give(game, 4, 0, 7).say).toEqual(['number-3']);
});

test('a second tap on a cog that is flying or eaten changes nothing', () => {
  const game = give(start(), 4, 0);
  expect(giveCog(game, 4)).toBe(game);
  expect(giveCog(game, 0)).toBe(game);
  expect(giveCog(game, 8)).toBe(game); // there are only 8
  expect(giveCog(game, -1)).toBe(game);
});

test('"Gotovo" can be used only when something was given', () => {
  expect(mayFinish(start())).toBe(false);
  expect(finishFeeding(start())).toEqual(start());
  expect(mayFinish(give(start(), 1))).toBe(true);
});

test('the right amount: he is fed, and the next round comes with all cogs back', () => {
  const fed = finishFeeding(give(start(), 0, 1, 2, 3, 4));
  expect(fed).toMatchObject({ stage: 'fed', misses: 0, say: ['hungry-yum'] });
  expect(mayFinish(fed)).toBe(false);
  expect(finishFeeding(fed)).toBe(fed);
  expect(giveCog(fed, 5)).toBe(fed); // a late tap
  expect(isLastFed(fed)).toBe(false);
  expect(goOnFeeding(fed)).toMatchObject({ at: 1, given: [], stage: 'give', say: ['feed-2'] });
});

test('too few: he keeps the cogs and is still hungry, and the child gives the rest', () => {
  const short = finishFeeding(give(start(), 0, 1, 2));
  expect(short).toMatchObject({ stage: 'give', given: [0, 1, 2], misses: 1, say: ['feed-hungry'] });
  // The second tap of a double tap is no second miss.
  expect(mayFinish(short)).toBe(false);
  expect(finishFeeding(short)).toBe(short);
  const more = give(short, 6);
  expect(more.say).toEqual(['number-4']);
  expect(mayFinish(more)).toBe(true);
  expect(finishFeeding(give(more, 7))).toMatchObject({ stage: 'fed', misses: 1 });
});

test('too many: he laughs, gives back the extra ones, counts again, and then it is right', () => {
  const laughs = finishFeeding(give(start(), 7, 6, 5, 4, 3, 2, 1));
  expect(laughs).toMatchObject({ stage: 'laugh', misses: 1, say: ['feed-too-many'] });
  expect(giveCog(laughs, 0)).toBe(laughs);
  const gives = goOnFeeding(laughs);
  expect(gives).toMatchObject({ stage: 'back', given: [7, 6, 5, 4, 3], say: [] });
  expect(giveCog(gives, 1)).toBe(gives);
  const said = from1(5).map((lit) => goOn(gives, lit));
  expect(said.map(({ stage }) => stage)).toEqual(Array(5).fill('count'));
  expect(said.map(({ say }) => say)).toEqual(from1(5).map((n) => [`number-${n}`]));
  expect(said.map(circlesFull)).toEqual(from1(5));
  expect(recount(laughs)).toMatchObject({ stage: 'fed', given: [7, 6, 5, 4, 3] });
});

test('every amount from every start ends with the right one', () => {
  for (const value of from1(10)) {
    for (const first of from1(value + 3)) {
      let game = finishFeeding(give(start([value]), ...from1(first).map((n) => n - 1)));
      if (first > value) game = recount(game);
      if (first < value) {
        game = finishFeeding(give(game, ...from1(value).map((n) => n - 1)));
      }
      expect(game).toMatchObject({ stage: 'fed', misses: first === value ? 0 : 1 });
      expect(game.given).toHaveLength(value);
    }
  }
});

test('after the 2nd miss as many cogs glow as are still needed', () => {
  const once = finishFeeding(give(start(), 1));
  expect(glowingCogs(once)).toEqual([]);
  const twice = finishFeeding(give(once, 3));
  expect(glowingCogs(twice)).toEqual([0, 2, 4]);
  expect(glowingCogs(give(twice, 7))).toEqual([0, 2]);
  expect(glowingCogs(give(twice, 0, 2, 4))).toEqual([]);
  expect(glowingCogs(finishFeeding(give(twice, 0, 2, 4)))).toEqual([]);
});

test('the circles fill with the cogs, and never show more than the number', () => {
  expect(circlesFull(start())).toBe(0);
  expect(circlesFull(give(start(), 0, 1))).toBe(2);
  expect(circlesFull(give(start(), 0, 1, 2, 3, 4, 5, 6))).toBe(5);
});

describe('the circles are gone after 3 right rounds', () => {
  const feed = (game: FeedGame) => {
    const { value } = game.rounds[game.at];
    return finishFeeding(give(game, ...from1(value).map((n) => n - 1)));
  };

  test('also in the middle of a game, but not before the round is over', () => {
    const third = feed(start([5, 2], 2));
    expect(showsCircles(third)).toBe(true);
    expect(showsCircles(goOnFeeding(third))).toBe(false);
    expect(showsCircles(start([5], 3))).toBe(false);
  });

  test('a round with a miss does not count', () => {
    const missed = recount(finishFeeding(give(start([1, 2], 2), 0, 1)));
    expect(missed.stage).toBe('fed');
    expect(goOnFeeding(missed).right).toBe(2);
    expect(afterRightRound(0)).toBe(1);
    expect(afterRightRound(3)).toBe(3);
  });

  test('they come back while he counts again', () => {
    const laughs = finishFeeding(give(start([1], 3), 0, 1));
    expect(showsCircles(laughs)).toBe(false);
    expect(showsCircles(goOn(laughs, 2))).toBe(true);
    expect(showsCircles(recount(laughs))).toBe(true);
  });
});

test('without a tap he says once more what to do', () => {
  const asked = remindToFeed(start());
  expect(asked.say).toEqual(['feed-5']);
  expect(remindToFeed(asked)).toBe(asked);
  const given = remindToFeed(give(asked, 0));
  expect(given.say).toEqual(['feed-tap-done']);
  expect(remindToFeed(given)).toBe(given);
  const short = remindToFeed(finishFeeding(given));
  expect(short.say).toEqual(['feed-hungry']);
  const fed = finishFeeding(give(start([1]), 0));
  expect(remindToFeed(fed)).toBe(fed);
});

describe('after the background', () => {
  test('he asks again, and the given cogs stay given', () => {
    expect(leaveFeeding(give(start(), 0, 1))).toMatchObject({ given: [0, 1], say: ['feed-5'] });
    const short = leaveFeeding(finishFeeding(give(start(), 0)));
    expect(short).toMatchObject({ misses: 1, say: ['feed-5'] });
    expect(mayFinish(short)).toBe(false);
  });

  test('he does not laugh again, and counts what is right', () => {
    const laughs = finishFeeding(give(start([2]), 0, 1, 2));
    for (const game of [laughs, goOnFeeding(laughs)]) {
      expect(leaveFeeding(game)).toMatchObject({
        stage: 'count',
        given: [0, 1],
        say: ['number-1'],
      });
    }
    const counts = goOn(laughs, 3);
    expect(leaveFeeding(counts)).toBe(counts); // goes on with this number
  });

  test('a round that is over does not come back', () => {
    const fed = finishFeeding(give(start([1, 2]), 0));
    expect(leaveFeeding(fed)).toMatchObject({ at: 1, stage: 'give' });
    const last = finishFeeding(give(start([1]), 0));
    expect(isLastFed(last)).toBe(true);
    expect(leaveFeeding(last)).toBe(last);
    expect(goOnFeeding(last)).toBe(last);
  });
});
