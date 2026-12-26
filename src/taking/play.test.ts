import { digits } from '../../content/numbers';
import { CARD_UNITS } from '../count/result';
import { pathToPoints } from '../strokes/path';
import type { Point } from '../types';
import {
  bubbleLine,
  glowing,
  isEating,
  mayRemind,
  nextPlay,
  type Play,
  type PlayEvent,
  startPlay,
} from './play';

const play = (from: Play, ...events: PlayEvent[]) => events.reduce(nextPlay, from);
const start = (all: number, eaten: number) => startPlay({ all, eaten });
const tap: PlayEvent = { type: 'tap' };
const remind: PlayEvent = { type: 'remind' };
const arrived: PlayEvent = { type: 'arrived' };
const line = (points: Point[]): PlayEvent => ({ type: 'line', line: points, card: CARD_UNITS });
const wrong = line([
  { x: 0, y: 100 },
  { x: 100, y: 100 },
]);

function count(from: Play): Play {
  let now = from;
  while (now.round.phase === 'count') now = play(now, { type: 'counted' });
  return now;
}
const counted = (all: number, eaten: number) => count(play(start(all, eaten), tap));
function eaten(all: number, some: number): Play {
  let now = counted(all, some);
  while (isEating(now)) now = play(now, arrived);
  return now;
}
function write(from: Play, id: string): Play {
  const { strokes } = digits.find((digit) => digit.id === id)!;
  return play(from, ...strokes.map(({ path }) => line(pathToPoints(path))));
}

test('Timo asks for a tap, and nothing else does anything before it', () => {
  const now = start(5, 2);
  expect(now).toMatchObject({ canWrite: false, taken: 0, round: { say: ['cheese-tap'] } });
  expect(play(now, wrong, arrived, { type: 'counted' }, { type: 'shown' })).toBe(now);
  expect(glowing(now)).toBe(0);
});

test('after the tap he counts every piece, and it glows with its number', () => {
  let now = play(start(5, 2), tap);
  const seen = [];
  while (now.round.phase === 'count') {
    seen.push([now.round.counted[now.round.lit - 1], glowing(now)]);
    expect(play(now, tap)).toBe(now);
    expect(play(now, wrong, arrived)).toBe(now);
    now = play(now, { type: 'counted' });
  }
  expect(seen).toEqual([1, 2, 3, 4, 5].map((number) => [number, number]));
});

test('then the mouse takes its pieces one by one, and the question comes when it has gone', () => {
  let now = counted(5, 2);
  expect(now).toMatchObject({ canWrite: false, taken: 0, round: { say: [] } });
  expect(play(now, tap, wrong)).toBe(now);
  now = play(now, arrived);
  expect(now).toMatchObject({ canWrite: false, taken: 1 });
  now = play(now, arrived);
  expect(now).toMatchObject({ canWrite: false, taken: 2 });
  now = play(now, arrived);
  expect(now).toMatchObject({
    canWrite: true,
    taken: 2,
    round: { phase: 'write', say: ['mouse-ate-2'] },
  });
  expect(isEating(now)).toBe(false);
  expect(play(now, arrived, tap)).toBe(now);
});

test('the right digit ends the round with the whole sentence', () => {
  const now = write(eaten(5, 2), '3');
  expect(now).toMatchObject({ missed: false, helped: false });
  expect(now.round).toMatchObject({ phase: 'done', say: ['taking-5-minus-2'] });
});

test('after a miss the pieces that are left are counted, and glow until the answer is right', () => {
  const now = play(eaten(5, 2), wrong);
  expect(now.round).toMatchObject({ phase: 'count', counted: [1, 2, 3] });
  expect(glowing(now)).toBe(1);
  const again = count(now);
  expect(again.round).toMatchObject({ phase: 'write', say: ['help-shape'] });
  expect(glowing(again)).toBe(3);
  const done = write(again, '3');
  expect(done).toMatchObject({ missed: true, helped: false, round: { phase: 'done' } });
  expect(glowing(done)).toBe(0);
});

test('from the second miss on the answer was shown', () => {
  const now = count(play(count(play(eaten(5, 2), wrong)), wrong));
  expect(now).toMatchObject({ helped: true, round: { say: ['help-start'] } });
});

test('nothing left: 0 is written, and after a miss there is nothing to count', () => {
  const now = eaten(4, 4);
  expect(play(now, wrong).round).toMatchObject({ phase: 'write', say: ['help-shape'] });
  expect(write(now, '0').round).toMatchObject({ phase: 'done', say: ['taking-4-minus-4'] });
});

test('a result with two digits is written digit by digit', () => {
  const half = write(eaten(20, 3), '1');
  expect(half.round).toMatchObject({ phase: 'write', say: ['sum-next-digit'], lines: [] });
  expect(half.before).toHaveLength(1);
  expect(write(half, '7').round).toMatchObject({ phase: 'done', say: ['taking-20-minus-3'] });
});

test('he reminds only once, and only before the tap', () => {
  const reminded = play(start(5, 2), remind);
  expect(reminded).toMatchObject({ reminded: true, round: { say: ['cheese-tap'] } });
  expect(reminded.round.say).not.toBe(start(5, 2).round.say); // said again
  for (const now of [reminded, play(start(5, 2), tap), counted(5, 2), eaten(5, 2)]) {
    expect(mayRemind(now)).toBe(false);
    expect(play(now, remind)).toBe(now);
  }
  expect(play(reminded, tap).round).toMatchObject({ phase: 'count', lit: 1 });
});

test('the next one starts fresh, but only when this one is done', () => {
  const next: PlayEvent = { type: 'start', taking: { all: 3, eaten: 1 } };
  const writing = eaten(5, 2);
  expect(play(writing, next)).toBe(writing);
  expect(play(write(writing, '3'), next)).toEqual(start(3, 1));
});

test('the bubble asks for the tap, is gone while the mouse eats, and never shows the answer early', () => {
  expect(bubbleLine(start(5, 2))).toBe('cheese-tap');
  expect(bubbleLine(play(start(5, 2), tap))).toBe('cheese-tap');
  expect(bubbleLine(counted(5, 2))).toBeUndefined();
  const writing = eaten(5, 2);
  expect(bubbleLine(writing)).toBe('mouse-ate-2');
  expect(bubbleLine(play(writing, wrong))).toBe('mouse-ate-2');
  expect(bubbleLine(count(play(writing, wrong)))).toBe('help-shape');
  expect(bubbleLine(write(writing, '3'))).toBe('taking-5-minus-2');
});
