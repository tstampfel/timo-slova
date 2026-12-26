import { checkedGlyphs } from '../../content/stroke-order';
import type { Progress } from '../types';
import { numbersMap, numbersShow, ROWS } from './numbersMap';

const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 10];

/** `numbers` are counted. The digits in `hard` were written with many misses. */
function progress(numbers: number[], hard: string[] = []): Progress {
  const written = [...new Set(numbers.flatMap((value) => String(value).split('')))];
  return {
    version: 1,
    glyphs: Object.fromEntries(
      written.map((id) => [
        id,
        {
          done: true,
          missesPerStroke: [hard.includes(id) ? 4 : 0],
          lastSeen: '2030-01-02T10:00:00.000Z',
        },
      ]),
    ),
    words: [],
    numbers,
    hand: 'right',
  };
}

const withStatus = (saved: Progress, status: string) =>
  ALL.filter((value) => numbersMap(saved).status(value) === status);

test('1-10 stand in two rows of five, with 0 below them', () => {
  expect(ROWS).toEqual([[1, 2, 3, 4, 5], [6, 7, 8, 9, 10], [0]]);
});

test('at first 1 is next and all others are later', () => {
  expect(withStatus(progress([]), 'next')).toEqual([1]);
  expect(withStatus(progress([]), 'later')).toEqual(ALL.slice(1));
});

test('counted numbers are done, and the one after them is next', () => {
  const saved = progress([1, 2]);
  expect(withStatus(saved, 'done')).toEqual([1, 2]);
  expect(withStatus(saved, 'next')).toEqual([3]);
  expect(numbersMap(saved).session).toEqual([3, 1]);
});

test('0 comes after 9, and 10 is the last one', () => {
  expect(withStatus(progress(ALL.slice(0, 9)), 'next')).toEqual([0]);
  expect(withStatus(progress(ALL.slice(0, 10)), 'next')).toEqual([10]);
});

test('a number written but not counted is still next, and letters do not count', () => {
  const saved = progress([1]);
  saved.glyphs['2'] = saved.glyphs['1'];
  saved.glyphs.I = saved.glyphs['1'];
  expect(withStatus(saved, 'done')).toEqual([1]);
  expect(withStatus(saved, 'next')).toEqual([2]);
});

test('a hard number is next again, before the new one, like on the letters map', () => {
  const saved = progress([1, 2], ['2']);
  expect(withStatus(saved, 'next')).toEqual([2]);
  expect(withStatus(saved, 'done')).toEqual([1]);
  expect(withStatus(saved, 'later')).toEqual(ALL.slice(2));
});

test('when all are done, no number is next, also when one is hard', () => {
  expect(withStatus(progress(ALL), 'done')).toEqual(ALL);
  const oneHard = progress(ALL, ['7']);
  expect(withStatus(oneHard, 'done')).toEqual(ALL);
  expect(numbersMap(oneHard).session[0]).toBe(7);
});

test('all numbers are offered, one after the other, so 4 comes after 3', () => {
  for (const [i, value] of ALL.entries()) {
    expect(withStatus(progress(ALL.slice(0, i)), 'next')).toEqual([value]);
  }
});

describe('when 4 and 5 are not checked', () => {
  const reallyChecked = [...checkedGlyphs];
  const onlyChecked = (ids: string[]) => checkedGlyphs.splice(0, checkedGlyphs.length, ...ids);
  beforeEach(() => onlyChecked(reallyChecked.filter((id) => id !== '4' && id !== '5')));
  afterEach(() => onlyChecked(reallyChecked));

  test('after 3 no number is next, and the finished ones still make a session', () => {
    const saved = progress([1, 2, 3]);
    expect(withStatus(saved, 'next')).toEqual([]);
    expect(withStatus(saved, 'later')).toEqual(ALL.slice(3));
    expect(numbersMap(saved).session).toEqual([1, 2]);
  });

  test.each([[[]], [[1]], [[1, 2, 3]], [[1, 2, 3, 4]], [[1, 2, 3, 5]], [[1, 2, 3, 6]]])(
    '4 and 5 are never new when %j are done',
    (done) => {
      const isNew = numbersMap(progress(done)).session.filter((value) => !done.includes(value));
      expect(isNew).not.toContain(4);
      expect(isNew).not.toContain(5);
    },
  );

  test('a finished 4 stays finished and comes back for practice', () => {
    const saved = progress([1, 2, 3, 4], ['4']);
    expect(withStatus(saved, 'done')).toEqual([1, 2, 3, 4]);
    expect(numbersMap(saved).session).toEqual([4, 1]);
  });
});

test('the game "Koliko ih je?" is there when 1-5 are done, and stays', () => {
  expect(numbersMap(progress([1, 2, 3, 4])).howMany).toBe(false);
  expect(numbersMap(progress([1, 2, 3, 4, 5])).howMany).toBe(true);
  expect(numbersMap(progress(ALL)).howMany).toBe(true);
});

test('the game "Koji nedostaje?" is there when 0 is done too, and stays', () => {
  expect(numbersMap(progress(ALL.slice(0, 9))).whichMissing).toBe(false);
  expect(numbersMap(progress(ALL.slice(0, 10))).whichMissing).toBe(true);
  expect(numbersMap(progress(ALL)).whichMissing).toBe(true);
});

test("Timo's machine is open only after 10, and stays when 10 is hard again", () => {
  expect(numbersMap(progress(ALL.slice(0, 10))).machine).toBe(false);
  expect(numbersMap(progress(ALL)).machine).toBe(true);
  expect(numbersMap(progress(ALL, ['1'])).machine).toBe(true);
});

test('the show after a lesson has no path, and no next number after the last one', () => {
  const show = (numbers: number[], finished?: number) =>
    numbersShow(
      numbersMap(
        progress(numbers),
        numbersMap(progress(numbers.filter((value) => value !== finished))),
      ),
    );
  expect(show([1, 2], 2)).toEqual(['open', 'bounce', 'pop', 'hop']);
  expect(show([1, 2])).toEqual([]);
  expect(show(ALL, 10)).toEqual(['open', 'bounce']);
});
