import { digits } from '../../content/numbers';
import { voiceLines } from '../../content/voice-lines';
import { CARD_UNITS } from '../count/result';
import type { Train } from '../engine/numberTrain';
import { pathToPoints } from '../strokes/path';
import type { Point } from '../types';
import {
  bubbleLine,
  litNumbers,
  mayLeave,
  mayRemind,
  nextPlay,
  type Play,
  type PlayEvent,
  startPlay,
} from './play';

const ONE_DIGIT: Train = { row: [3, 4, 5, 6, 7, 8], missing: 7 };
const TWO_DIGITS: Train = { row: [11, 12, 13, 14, 15, 16], missing: 14 };
const BACKWARDS: Train = { row: [20, 19, 18, 17, 16, 15], missing: 18 };

const play = (from: Play, ...events: PlayEvent[]) => events.reduce(nextPlay, from);
const rolled: PlayEvent = { type: 'rolled' };
const leave: PlayEvent = { type: 'leave' };
const line = (points: Point[]): PlayEvent => ({ type: 'line', line: points, card: CARD_UNITS });
const wrong = line([
  { x: 0, y: 100 },
  { x: 100, y: 100 },
]);
const standing = (train: Train) => play(startPlay(train), rolled);

function write(from: Play, id: string): Play {
  const { strokes } = digits.find((digit) => digit.id === id)!;
  return play(from, ...strokes.map(({ path }) => line(pathToPoints(path))));
}
/** What Timo says until he has nothing to count. */
function read(from: Play) {
  const said = [];
  let now = from;
  while (now.round.phase === 'count') {
    said.push(now.round.counted[now.round.lit - 1]);
    expect(litNumbers(now)).toEqual(said);
    now = play(now, { type: 'counted' });
  }
  return { said, now };
}

test('Timo asks at once, and the card waits until the train stands', () => {
  const start = startPlay(ONE_DIGIT);
  expect(start).toMatchObject({ stage: 'comes', round: { say: ['train-ask'] } });
  expect(play(start, wrong, leave, { type: 'again' }, { type: 'remind' })).toBe(start);
  expect(play(start, rolled, wrong).round.phase).toBe('count');
});

test('the written number moves into its wagon, then the whole train is read and praised', () => {
  const written = write(standing(ONE_DIGIT), '7');
  expect(written.round).toMatchObject({ phase: 'move', inRow: true, say: [] });
  expect(bubbleLine(written)).toBeUndefined();
  const { said, now } = read(play(written, { type: 'moved' }));
  expect(said).toEqual(ONE_DIGIT.row);
  expect(now).toMatchObject({ stage: 'stands', round: { phase: 'done', say: ['how-many-7'] } });
  expect(litNumbers(now)).toEqual(ONE_DIGIT.row);
});

test('of two digits the first one moves to the left, and only both together go into the wagon', () => {
  const first = write(standing(TWO_DIGITS), '1');
  expect(first.round).toMatchObject({ phase: 'write', inRow: false, say: ['sum-next-digit'] });
  expect(first.before).toHaveLength(1);
  const both = write(first, '4');
  expect(both.round).toMatchObject({ phase: 'move', inRow: true });
  expect(both.before).toBe(first.before);
  expect(read(play(both, { type: 'moved' })).said).toEqual(TWO_DIGITS.row);
});

test('the last train is read backwards', () => {
  const written = write(write(standing(BACKWARDS), '1'), '8');
  expect(read(play(written, { type: 'moved' })).said).toEqual(BACKWARDS.row);
});

test.each<[string, Train, number[]]>([
  ['up to the gap', TWO_DIGITS, [11, 12, 13]],
  ['backwards too', BACKWARDS, [20, 19]],
  ['the others, with the gap in front', { ...ONE_DIGIT, missing: 3 }, [4, 5, 6, 7, 8]],
])('after a miss he reads %s, and the bubble keeps the question', (_, train, expected) => {
  const missed = play(standing(train), wrong);
  expect(bubbleLine(missed)).toBe('train-ask');
  const { said, now } = read(missed);
  expect(said).toEqual(expected);
  expect(now.round).toMatchObject({ phase: 'write', say: ['help-shape'], shown: { misses: 1 } });
  const again = read(play(now, wrong)).now;
  expect(again.round).toMatchObject({ say: ['help-start'], shown: { misses: 2 } }); // the dot is there
});

test('when all is read the train whistles and drives on, and then he is quiet', () => {
  const done = read(play(write(standing(ONE_DIGIT), '7'), { type: 'moved' })).now;
  const leaves = play(done, leave);
  expect(leaves).toMatchObject({ stage: 'leaves', round: { say: ['train-whistle'] } });
  expect(play(leaves, leave, { type: 'start', train: TWO_DIGITS })).toBe(leaves);
  const gone = play(leaves, rolled);
  expect(gone).toMatchObject({ stage: 'gone', round: { say: [] } });
  expect(bubbleLine(gone)).toBeUndefined();
  expect(play(gone, rolled, leave, { type: 'again' }, { type: 'remind' })).toBe(gone);
  const next = play(gone, { type: 'start', train: TWO_DIGITS });
  expect(next).toEqual(startPlay(TWO_DIGITS));
  expect(play(next, { type: 'start', train: ONE_DIGIT })).toBe(next);
});

test('a tap on the train while he reads goes on at once, but not before the number is in it', () => {
  const written = write(standing(ONE_DIGIT), '7');
  for (const early of [standing(ONE_DIGIT), play(standing(ONE_DIGIT), wrong), written]) {
    expect(mayLeave(early)).toBe(false);
    expect(play(early, leave)).toBe(early);
  }
  const reading = play(written, { type: 'moved' }, { type: 'counted' });
  const leaves = play(reading, leave);
  expect(leaves).toMatchObject({ stage: 'leaves', round: { phase: 'done' } });
  expect(bubbleLine(leaves)).toBe('train-whistle');
  expect(play(leaves, { type: 'counted' })).toBe(leaves); // a late end of the number
});

test('he asks once more, but only before the first line, and the speaker as often as wanted', () => {
  const start = standing(TWO_DIGITS);
  const reminded = play(start, { type: 'remind' });
  expect(reminded.round.say).toEqual(['train-ask']);
  expect(reminded.round.say).not.toBe(start.round.say); // a new list is said again
  expect(mayRemind(reminded)).toBe(false);
  expect(mayRemind(read(play(start, wrong)).now)).toBe(false);
  const first = write(start, '1');
  expect(mayRemind(first)).toBe(false);
  const again = play(first, { type: 'again' });
  expect(again.round).toMatchObject({ say: ['train-ask'], glyph: { id: '4' } });
  expect(again.before).toBe(first.before);
  const missed = play(start, wrong);
  expect(play(missed, { type: 'again' })).toBe(missed); // he reads
});

test('every number has its line of praise with the right word', () => {
  for (let value = 1; value <= 20; value++) {
    const word = voiceLines[`number-${value}`].text;
    const praise = voiceLines[`how-many-${value}`].text;
    expect(praise.toLowerCase()).toBe(`${word}! bravo!`);
  }
});
