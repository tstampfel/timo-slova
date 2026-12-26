import { freshProgress } from '../storage/progress';
import { type Bridge, bridgeOpen, nextBridge } from './bridge';

jest.mock('@react-native-async-storage/async-storage', () => ({}));

/** Finished, the first one seen longest ago. */
function progress(done: string[], hard: string[] = [], numbers: number[] = []) {
  const saved = { ...freshProgress(), numbers };
  done.forEach((id, day) => {
    saved.glyphs[id] = {
      done: true,
      missesPerStroke: [hard.includes(id) ? 4 : 3],
      lastSeen: new Date(Date.UTC(2030, 0, 1 + day)).toISOString(),
    };
  });
  return saved;
}
const digits = (values: number[], hard: string[] = []) =>
  progress(values.filter((value) => value < 10).map(String), hard, values);

type Args = Parameters<typeof nextBridge>;
/** The glyphs of a first game, not mixed: this random always takes the first one that is left. */
const pickPlanks = (section: Args[0], saved: Args[1]) =>
  nextBridge(section, saved, undefined, () => 0).glyphs;

test('it opens with 5 finished letters, and digits do not count for them', () => {
  expect(bridgeOpen('letters', progress(['I', 'T', 'A', 'M', 'O']))).toBe(true);
  expect(bridgeOpen('letters', progress(['I', 'T', 'A', 'M', '1', '2'], [], [1, 2]))).toBe(false);
});

test('a letter that is only started does not count and is not asked', () => {
  const saved = progress(['I', 'T', 'A', 'M', 'O']);
  saved.glyphs.I.done = false;
  expect(bridgeOpen('letters', saved)).toBe(false);
  expect(pickPlanks('letters', saved)).toEqual(['T', 'A', 'M', 'O']);
});

test('it opens with 5 counted numbers, and a digit that is only written does not count', () => {
  expect(bridgeOpen('numbers', digits([1, 2, 3, 4, 5]))).toBe(true);
  const saved = progress(['1', '2', '3', '4', '5'], [], [1, 2, 3, 4]);
  expect(bridgeOpen('numbers', saved)).toBe(false);
  expect(pickPlanks('numbers', saved)).toEqual(['1', '2', '3', '4']);
});

test('five different ones, those not seen for the longest time first', () => {
  const saved = progress(['O', 'M', 'E', 'I', 'T', 'A', 'U']);
  expect(pickPlanks('letters', saved)).toEqual(['O', 'M', 'E', 'I', 'T']);
});

test('hard ones are asked before all others, but one that is not hard comes first', () => {
  const saved = progress(['O', 'M', 'E', 'I', 'T', 'A', 'U'], ['U', 'T']);
  expect(pickPlanks('letters', saved)).toEqual(['O', 'T', 'U', 'M', 'E']);
  expect(pickPlanks('numbers', digits([1, 2, 3, 4, 5, 6], ['6']))).toEqual([
    ...['1', '6', '2', '3', '4'],
  ]);
});

test('10 is never asked', () => {
  const saved = digits([10, 9, 8, 7, 6, 0], ['9']);
  expect([...pickPlanks('numbers', saved)].sort()).toEqual(['0', '6', '7', '8', '9']);
});

test('picking changes nothing in the progress', () => {
  const saved = progress(['O', 'M', 'E', 'I', 'T', 'A'], ['A']);
  const before = JSON.stringify(saved);
  pickPlanks('letters', saved);
  expect(JSON.stringify(saved)).toBe(before);
});

describe('"Još jednom"', () => {
  const ORDER = ['O', 'M', 'E', 'I', 'T', 'A', 'U', 'S', 'L', 'N', 'V', 'K'];

  /** The glyphs of some games in a row, in one visit. */
  function play(saved: Args[1], games: number) {
    const played: string[][] = [];
    let bridge: Bridge | undefined;
    for (let game = 0; game < games; game++) {
      bridge = nextBridge('letters', saved, bridge);
      played.push(bridge.glyphs);
    }
    return played;
  }
  const inOrder = (ids: string[]) => ORDER.filter((id) => ids.includes(id)).join('');

  test.each([
    [5, ['OMEIT', 'OMEIT', 'OMEIT']],
    [6, ['OMEIT', 'OMEIA', 'OMETA']], // the 6th and 1-4, then 5, 6 and 1-3
    [7, ['OMEIT', 'OMEAU', 'OITAU']], // 6, 7 and 1-3, then 4-7 and 1
    [10, ['OMEIT', 'AUSLN', 'OMEIT']],
    [12, ['OMEIT', 'AUSLN', 'OMEVK']],
  ])('with %i finished it goes on in the list, and from the front at its end', (count, games) => {
    expect(play(progress(ORDER.slice(0, count)), 3).map(inOrder)).toEqual(games);
  });

  test('a new visit starts from the front', () => {
    const saved = progress(ORDER);
    play(saved, 2);
    expect(inOrder(play(saved, 1)[0])).toBe('OMEIT');
  });

  const NOT_HARD = (hard: string[]) => (id: string) => !hard.includes(id);
  test.each([
    ['none', []],
    ['one', ['M']],
    ['all but one', ORDER.filter((id) => id !== 'T')],
    ['all', ORDER],
  ])('%s hard: never the same one twice, and the first one follows the rules', (_, hard) => {
    for (const count of [5, 6, 7, 12]) {
      const saved = progress(ORDER.slice(0, count), hard);
      for (let visit = 0; visit < 40; visit++) {
        const games = play(saved, 5);
        games.forEach((glyphs, game) => {
          expect(new Set(glyphs).size).toBe(5);
          const before = games[game - 1]?.at(-1);
          expect(glyphs[0]).not.toBe(before);
          const easy = glyphs.filter(NOT_HARD(hard)).filter((id) => id !== before);
          if (easy.length > 0) expect(easy).toContain(glyphs[0]);
        });
      }
    }
  });

  test('when the only one that is not hard ended the game before, a hard one comes first', () => {
    const saved = progress(ORDER.slice(0, 5), ['O', 'M', 'E', 'I']);
    const before = { glyphs: ['O', 'M', 'E', 'I', 'T'], next: 0 };
    for (let game = 0; game < 50; game++) {
      expect(['O', 'M', 'E', 'I']).toContain(nextBridge('letters', saved, before).glyphs[0]);
    }
  });

  test('the order is mixed: every one comes first, and every one comes last', () => {
    const saved = progress(ORDER.slice(0, 5));
    const games = Array.from({ length: 300 }, () => nextBridge('letters', saved).glyphs);
    expect(new Set(games.map((glyphs) => glyphs[0])).size).toBe(5);
    expect(new Set(games.map((glyphs) => glyphs[4])).size).toBe(5);
  });
});
