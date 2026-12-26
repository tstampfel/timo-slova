import { digits } from '../../content/numbers';
import type { Sum } from '../engine/adding';
import { boxOf } from '../strokes/free';
import { pathToPoints } from '../strokes/path';
import type { Point } from '../types';
import {
  bubbleLine,
  CARD_UNITS,
  cogsIn,
  nextPlay,
  type Play,
  type PlayEvent,
  startPlay,
} from './play';

const sum = (first: number, second: number): Sum => ({ first, second });
const play = (from: Play, ...events: PlayEvent[]) => events.reduce(nextPlay, from);
const tap = (side: 'first' | 'second'): PlayEvent => ({ type: 'tap', side });
const counted: PlayEvent = { type: 'counted' };
const line = (points: Point[]): PlayEvent => ({ type: 'line', line: points, card: CARD_UNITS });
const wrong = line([
  { x: 0, y: 100 },
  { x: 100, y: 100 },
]);

/** Timo counts until he has nothing to count. */
function count(from: Play): Play {
  let now = from;
  while (now.round.phase === 'count') now = play(now, counted);
  return now;
}
const filled = (one: Sum) => count(play(startPlay(one), tap('first'), tap('second')));

/** The child writes a digit, moved to the side by `dx`. */
function write(from: Play, id: string, dx = 0): Play {
  const { strokes } = digits.find((digit) => digit.id === id)!;
  const lines = strokes.map(({ path }) => pathToPoints(path).map(({ x, y }) => ({ x: x + dx, y })));
  return play(from, ...lines.map(line));
}

test('it begins with the question, and the card waits for the cogs', () => {
  const start = startPlay(sum(3, 2));
  expect(start).toMatchObject({ canWrite: false, round: { say: ['sum-3-plus-2-ask'] } });
  expect(cogsIn(start)).toEqual({ first: 0, second: 0 });
  expect(play(start, wrong)).toBe(start);
});

test('the cogs of a funnel fall one by one, and the other funnel counts on', () => {
  let now = play(startPlay(sum(3, 2)), tap('first'));
  const seen = [];
  while (now.round.phase === 'count') {
    seen.push(now.round.counted[now.round.lit - 1]);
    now = play(now, counted);
  }
  expect(seen).toEqual([1, 2, 3]);
  expect(cogsIn(now)).toEqual({ first: 3, second: 0 });
  expect(now).toMatchObject({ canWrite: false, round: { say: [] } });
  now = play(now, tap('second'));
  expect(now.round.counted[now.round.lit - 1]).toBe(4);
  expect(cogsIn(now)).toEqual({ first: 3, second: 1 });
  now = count(now);
  expect(cogsIn(now)).toEqual({ first: 3, second: 2 });
  expect(now).toMatchObject({ canWrite: true, round: { phase: 'write', say: ['sum-how-many'] } });
});

test('the right funnel may be the first one', () => {
  const now = play(startPlay(sum(3, 2)), tap('second'), counted);
  expect(cogsIn(now)).toEqual({ first: 0, second: 2 });
  expect(cogsIn(play(now, tap('first'), counted))).toEqual({ first: 1, second: 2 });
});

test('a tap on the other funnel while cogs fall is not lost, and a second tap does nothing', () => {
  const now = play(startPlay(sum(3, 2)), tap('first'), tap('second'));
  expect(cogsIn(now)).toEqual({ first: 1, second: 0 });
  expect(play(now, tap('first'), tap('second'))).toBe(now);
  expect(count(now).canWrite).toBe(true);
});

test('the right digit ends the sum with the whole sentence', () => {
  const now = write(filled(sum(3, 2)), '5');
  expect(now.round).toMatchObject({ phase: 'done', say: ['sum-3-plus-2'] });
  expect(now).toMatchObject({ missed: false, helped: false });
});

test('after a miss Timo counts all the cogs, then the child tries again', () => {
  const now = play(filled(sum(3, 2)), wrong);
  expect(now).toMatchObject({ missed: true, round: { phase: 'count', lit: 1 } });
  expect(now.round.counted).toEqual([1, 2, 3, 4, 5]);
  const again = count(now);
  expect(again).toMatchObject({ canWrite: true, round: { phase: 'write', say: ['help-shape'] } });
  expect(cogsIn(again)).toEqual({ first: 3, second: 2 });
  expect(write(again, '5')).toMatchObject({ helped: false, round: { phase: 'done' } });
});

test('from the second miss of a line on the answer was shown', () => {
  const once = count(play(filled(sum(2, 2)), wrong));
  expect(once.helped).toBe(false);
  const twice = count(play(once, wrong));
  expect(twice).toMatchObject({ helped: true, round: { shown: { misses: 2 } } });
  expect(write(twice, '4')).toMatchObject({ helped: true, round: { phase: 'done' } });
});

test('one miss in each of two lines or digits is not help', () => {
  const half = write(count(play(filled(sum(7, 3)), wrong)), '1');
  const now = write(count(play(half, wrong)), '0');
  expect(now).toMatchObject({ missed: true, helped: false, round: { phase: 'done' } });
});

/** They draw the line that is next together. */
function together(from: Play): Play {
  let now = from;
  for (let i = 0; i < 4; i++) {
    now = count(play(now, wrong));
    if (now.round.phase === 'replay') now = play(now, { type: 'shown' });
  }
  expect(now.round.phase).toBe('together');
  return play(now, { type: 'shown' });
}

test('a line drawn together ends the sum too, but with help', () => {
  expect(together(filled(sum(1, 2)))).toMatchObject({ helped: true, round: { phase: 'done' } });
  // Also when only the first digit was drawn together.
  const ten = write(together(filled(sum(7, 3))), '0');
  expect(ten).toMatchObject({ helped: true, round: { phase: 'done' } });
});

describe('two digits', () => {
  test.each([
    [sum(7, 3), '1', '0'],
    [sum(10, 1), '1', '1'],
    [sum(10, 3), '1', '3'],
    [sum(8, 9), '1', '7'],
    [sum(10, 10), '2', '0'],
  ])('%j is written as %s and %s', (one, tens, units) => {
    const half = write(filled(one), tens);
    expect(half.round).toMatchObject({ phase: 'write', say: ['sum-next-digit'], lines: [] });
    // The first digit stands on the card, to the left of the second one.
    const { left, right } = boxOf(half.before.flat());
    expect(left).toBeGreaterThan(CARD_UNITS.left);
    const second = digits.find(({ id }) => id === units)!;
    const points = second.strokes.flatMap(({ path }) => pathToPoints(path));
    expect(right).toBeLessThan(boxOf(points).left);
    const now = write(half, units);
    expect(now.round).toMatchObject({
      phase: 'done',
      say: [`sum-${one.first}-plus-${one.second}`],
    });
    expect(now.before).toBe(half.before);
  });

  test('the first digit keeps nearly its size', () => {
    const { top, bottom } = boxOf(write(filled(sum(10, 10)), '2').before.flat());
    expect(bottom - top).toBeGreaterThan(85);
  });

  test('a 0 on top of the 1 is no miss at first', () => {
    const now = write(write(filled(sum(7, 3)), '1'), '0', -40);
    expect(now).toMatchObject({ missed: false, round: { phase: 'write', say: ['help-shape'] } });
    expect(write(now, '0', 30).round.phase).toBe('done');
  });

  test('a miss in the second digit counts the cogs, and the first digit stays', () => {
    const half = write(filled(sum(7, 3)), '1');
    const missed = play(half, wrong);
    expect(missed.round.counted).toHaveLength(10);
    expect(count(missed)).toMatchObject({ before: half.before, round: { phase: 'write' } });
  });
});

test('the next sum starts fresh, but only when this one is done', () => {
  const next: PlayEvent = { type: 'start', sum: sum(1, 1) };
  const writing = filled(sum(3, 2));
  expect(play(writing, next)).toBe(writing);
  const now = play(write(writing, '5'), next);
  expect(now).toEqual(startPlay(sum(1, 1)));
  expect(play(now, next)).toBe(now);
});

test('he reminds once for each sum, while a funnel waits and no cog falls', () => {
  const remind: PlayEvent = { type: 'remind' };
  const start = startPlay(sum(3, 2));
  const falling = play(start, tap('first'));
  for (const now of [start, count(falling)]) {
    const reminded = play(now, remind);
    expect(reminded).toMatchObject({ canWrite: false, round: { say: ['sum-tap'] } });
    expect(cogsIn(reminded)).toEqual(cogsIn(now));
    expect(bubbleLine(reminded)).toBe('sum-3-plus-2-ask');
    expect(play(reminded, remind)).toBe(reminded);
  }
  const later = count(play(start, remind, tap('first')));
  const both = play(count(falling), remind, tap('second'));
  expect(both.round.counted[both.round.lit - 1]).toBe(4); // it counts on
  for (const now of [later, falling, both, filled(sum(3, 2)), write(filled(sum(3, 2)), '5')]) {
    expect(play(now, remind)).toBe(now);
  }
});

test('the bubble shows the sum until the card opens, then the question, and never the result', () => {
  const falling = play(startPlay(sum(3, 2)), tap('first'));
  for (const now of [startPlay(sum(3, 2)), falling, count(falling)]) {
    expect(bubbleLine(now)).toBe('sum-3-plus-2-ask');
  }
  const writing = filled(sum(3, 2));
  const missed = play(writing, wrong);
  for (const now of [writing, missed]) expect(bubbleLine(now)).toBe('sum-how-many');
  expect(bubbleLine(count(missed))).toBe('help-shape');
  expect(bubbleLine(write(writing, '5'))).toBe('sum-3-plus-2');
});
