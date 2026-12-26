import { digits } from '../../content/numbers';
import { CARD_UNITS } from '../count/result';
import { pathToPoints } from '../strokes/path';
import type { Point } from '../types';
import {
  bubbleLine,
  glowing,
  inside,
  mayRemind,
  nextPlay,
  outside,
  type Play,
  type PlayEvent,
  startPlay,
} from './play';

const play = (from: Play, ...events: PlayEvent[]) => events.reduce(nextPlay, from);
const start = (before: number, change: number) => startPlay({ before, change });
const over: PlayEvent = { type: 'over' };
const remind: PlayEvent = { type: 'remind' };
const line = (points: Point[]): PlayEvent => ({ type: 'line', line: points, card: CARD_UNITS });
const wrong = line([
  { x: 0, y: 100 },
  { x: 100, y: 100 },
]);

function writing(before: number, change: number): Play {
  let now = start(before, change);
  while (now.stage !== 'write') now = play(now, over);
  return now;
}
function count(from: Play): Play {
  let now = from;
  while (now.round.phase === 'count') now = play(now, { type: 'counted' });
  return now;
}
function write(from: Play, id: string): Play {
  const { strokes } = digits.find((digit) => digit.id === id)!;
  return play(from, ...strokes.map(({ path }) => line(pathToPoints(path))));
}

test('the bus comes, he says who gets in, they do one by one, and then he asks', () => {
  let now = start(4, 2);
  const seen = [];
  for (;;) {
    seen.push([now.stage, now.round.say, inside(now), outside(now).map((one) => one.passenger)]);
    if (now.stage === 'write') break;
    expect(play(now, wrong, remind, { type: 'counted' }, { type: 'shown' })).toBe(now);
    now = play(now, over);
  }
  expect(seen).toEqual([
    ['drive', [], 4, [4, 5]],
    ['say', ['bus-in-2'], 4, [4, 5]],
    ['walk', [], 4, [4, 5]],
    ['walk', [], 5, [5]],
    ['write', ['bus-how-many'], 6, []],
  ]);
  expect(play(now, over)).toBe(now);
});

test('the last ones get out, one by one, and stay at the stop', () => {
  let now = start(5, -2);
  const seen = [];
  for (;;) {
    seen.push([now.stage, now.round.say, inside(now), outside(now).map((one) => one.passenger)]);
    if (now.stage === 'write') break;
    now = play(now, over);
  }
  expect(seen).toEqual([
    ['drive', [], 5, []],
    ['say', ['bus-out-2'], 5, []],
    ['walk', [], 4, [4]],
    ['walk', [], 3, [4, 3]],
    ['write', ['bus-how-many'], 3, [4, 3]],
  ]);
});

test('only one walks at a time', () => {
  const walkers = (now: Play) => outside(now).filter(({ walks }) => walks);
  for (const change of [3, -3]) {
    let now = play(start(5, change), over, over);
    for (let place = 0; place < 3; place++) {
      expect(walkers(now)).toMatchObject([{ place }]);
      now = play(now, over);
    }
    expect(walkers(now)).toEqual([]);
  }
});

test('the right number ends the stop with the whole sentence, plus or minus', () => {
  const plus = write(writing(4, 1), '5');
  expect(plus).toMatchObject({ helped: false, round: { phase: 'done', say: ['sum-4-plus-1'] } });
  const minus = write(writing(4, -1), '3');
  expect(minus.round).toMatchObject({ phase: 'done', say: ['taking-4-minus-1'] });
});

test('10 is written digit by digit', () => {
  const half = write(writing(8, 2), '1');
  expect(half.round).toMatchObject({ phase: 'write', say: ['sum-next-digit'], lines: [] });
  expect(mayRemind(half)).toBe(false);
  expect(write(half, '0').round).toMatchObject({ phase: 'done', say: ['sum-8-plus-2'] });
});

test('after a miss all in the bus are counted, and glow until the number is right', () => {
  const now = play(writing(5, -2), wrong);
  expect(now.round).toMatchObject({ phase: 'count', counted: [1, 2, 3] });
  expect(glowing(now)).toBe(1);
  const again = count(now);
  expect(again.round).toMatchObject({ phase: 'write', say: ['help-shape'] });
  expect(glowing(again)).toBe(3);
  expect(glowing(write(again, '3'))).toBe(0);
});

test('he asks once more, but only while nothing is written', () => {
  const now = writing(4, 1);
  const reminded = play(now, remind);
  expect(reminded.round.say).toEqual(['bus-how-many']);
  expect(reminded.round.say).not.toBe(now.round.say); // said again
  const { strokes } = digits.find(({ id }) => id === '5')!;
  const begun = play(now, line(pathToPoints(strokes[0].path)));
  const missed = count(play(now, wrong));
  for (const other of [reminded, begun, missed, write(now, '5'), start(4, 1)]) {
    expect(play(other, remind)).toBe(other);
  }
});

test('after the last stop the bus drives to the sea', () => {
  const done = write(writing(4, 1), '5');
  const drives = play(done, over);
  expect(drives).toMatchObject({ stage: 'toSea', round: { say: [] } });
  const there = play(drives, over);
  expect(there).toMatchObject({ stage: 'sea', round: { say: ['bravo'] } });
  expect(inside(there)).toBe(5);
  expect(play(there, over, wrong)).toBe(there);
});

test('the next stop starts fresh, but only when this one is done', () => {
  const next: PlayEvent = { type: 'start', stop: { before: 5, change: -1 } };
  const now = writing(4, 1);
  expect(play(now, next)).toBe(now);
  expect(play(write(now, '5'), next)).toEqual(start(5, -1));
});

test('the bubble never shows the number before it is written', () => {
  const lines = [];
  let now = start(4, 1);
  for (; now.stage !== 'write'; now = play(now, over)) lines.push(bubbleLine(now));
  expect(lines).toEqual([undefined, 'bus-in-1', 'bus-in-1']);
  expect(bubbleLine(now)).toBe('bus-how-many');
  expect(bubbleLine(play(now, wrong))).toBe('bus-how-many');
  expect(bubbleLine(count(play(now, wrong)))).toBe('help-shape');
  const done = write(now, '5');
  expect(bubbleLine(done)).toBe('sum-4-plus-1');
  expect(bubbleLine(play(done, over))).toBeUndefined();
  expect(bubbleLine(play(done, over, over))).toBe('bravo');
});
