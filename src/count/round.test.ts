import { letters } from '../../content/letters';
import { digits } from '../../content/numbers';
import { pathToPoints } from '../strokes/path';
import type { Point } from '../types';
import { nextRound, type Round, type RoundEvent, startRound as startTask } from './round';
import { howManyTask, listenWriteTask, whichMissingTask } from './tasks';

const startRound = (value: number) => startTask(howManyTask(value));
const digit = (value: number) => digits.find(({ id }) => id === String(value))!;
const right = (value: number, stroke = 0): RoundEvent => ({
  type: 'line',
  line: pathToPoints(digit(value).strokes[stroke].path),
});
const WRONG: Point[] = [
  { x: 0, y: 100 },
  { x: 100, y: 100 },
];
const wrong: RoundEvent = { type: 'line', line: WRONG };

const play = (round: Round, ...events: RoundEvent[]) => events.reduce(nextRound, round);
/** Timo counts all the cogs. */
const count = (round: Round) =>
  play(
    round,
    ...Array.from({ length: round.counted.length }, () => ({ type: 'counted' }) as const),
  );
const miss = (round: Round) => count(play(round, wrong));

test('a round asks how many there are, without help', () => {
  expect(startRound(3)).toMatchObject({ phase: 'write', say: ['how-many'] });
});

test.each([1, 2, 3, 4, 5, 6, 7, 8, 9])('%i written right is praised with its own line', (value) => {
  const lines = digit(value).strokes.map((_, stroke) => right(value, stroke));
  const round = play(startRound(value), ...lines);
  expect(round).toMatchObject({ phase: 'done', say: [`how-many-${value}`] });
  expect(round.lines).toHaveLength(lines.length);
});

test('after the first line of 4 there is one more', () => {
  expect(play(startRound(4), right(4))).toMatchObject({ phase: 'write', say: ['one-more'] });
});

test('after a miss one cog lights up per number, then the child tries again without help', () => {
  let round = play(startRound(3), wrong);
  const lit = [];
  while (round.phase === 'count') {
    lit.push(round.lit);
    round = play(round, { type: 'counted' });
  }
  expect(lit).toEqual([1, 2, 3]);
  expect(round).toMatchObject({ phase: 'write', shown: { misses: 1 }, say: ['help-shape'] });
  expect(round.lines).toEqual([]);
});

test('after the second miss the dot is there, and Timo says so', () => {
  const round = miss(miss(startRound(3)));
  expect(round).toMatchObject({ phase: 'write', shown: { misses: 2 }, say: ['help-start'] });
});

test('no line counts while Timo counts, and nothing is counted while the child writes', () => {
  const counting = play(startRound(3), wrong);
  expect(play(counting, right(3))).toBe(counting);
  expect(play(counting, { type: 'shown' })).toBe(counting);
  const writing = startRound(3);
  expect(play(writing, { type: 'counted' }, { type: 'shown' })).toBe(writing);
});

test('after the third miss Timo also draws the line, then the child tries again', () => {
  const round = miss(miss(miss(startRound(3))));
  expect(round.phase).toBe('replay');
  const again = play(round, { type: 'shown' });
  expect(again).toMatchObject({ phase: 'write', say: ['help-start'], lines: [] });
  expect(play(again, right(3)).phase).toBe('done');
});

const fourMisses = (round: Round) => miss(play(miss(miss(miss(round))), { type: 'shown' }));

test('after the fourth miss they draw it together, with the same end as any other', () => {
  const together = fourMisses(startRound(3));
  expect(together).toMatchObject({ phase: 'together', say: ['help-together'], lines: [] });
  expect(together.shown.stroke).toBe(0);
  const done = play(together, { type: 'shown' });
  expect(done).toMatchObject({ phase: 'done', say: ['how-many-3'] });
  expect(done.lines).toHaveLength(1);
});

test('a line drawn together is followed by the next line, without help again', () => {
  const next = play(fourMisses(startRound(4)), { type: 'shown' });
  expect(next).toMatchObject({ phase: 'write', say: ['one-more'] });
  expect(next.shown).toMatchObject({ stroke: 1, misses: 0 });
  expect(play(next, right(4, 1))).toMatchObject({ phase: 'done', say: ['how-many-4'] });
});

test('a miss on the second line keeps the first one, and the misses start again there', () => {
  const round = miss(play(miss(startRound(4)), right(4)));
  expect(round.phase).toBe('write');
  expect(round.lines).toHaveLength(1);
  expect(round.shown).toMatchObject({ stroke: 1, misses: 1 });
});

test('the next round starts fresh, but only when this one is done', () => {
  const start: RoundEvent = { type: 'start', task: howManyTask(5) };
  const writing = miss(startRound(3));
  expect(play(writing, start)).toBe(writing);
  const next = play(writing, right(3), start);
  expect(next).toEqual(startRound(5));
  expect(play(next, start)).toBe(next); // the second tap of a double tap
});

test('the digit may be written to the side, and its next line belongs there', () => {
  const beside = (stroke: number, dx: number): RoundEvent => ({
    type: 'line',
    line: pathToPoints(digit(4).strokes[stroke].path).map(({ x, y }) => ({ x: x + dx, y })),
  });
  const first = play(startRound(4), beside(0, 30));
  expect(first.phase).toBe('write');
  expect(first.places[0]).toEqual({ x: 30, y: 0, scale: 1 });
  expect(play(first, beside(1, 30)).phase).toBe('done');
  expect(play(first, beside(1, 0)).phase).toBe('count');

  const done = play(fourMisses(first), { type: 'shown' });
  expect(done.lines[1][0]).toEqual({ x: 90, y: 0 });
  const next = play(done, { type: 'start', task: howManyTask(5) });
  expect(next.places[0]).toEqual({ x: 0, y: 0, scale: 1 });
});

describe('with a row of numbers', () => {
  const task = whichMissingTask({ row: [3, 4, 5, 6, 7], missing: 5 });
  const five = [right(5, 0), right(5, 1)];

  test('a round asks which one is missing, without help', () => {
    const round = startTask(task);
    expect(round).toMatchObject({ phase: 'write', inRow: false });
    expect(round.glyph.id).toBe('5');
    expect(round.say).toEqual(['which-missing']);
  });

  test('after a miss Timo reads the row up to the gap, then the child tries again', () => {
    const reading = play(startTask(task), wrong);
    expect(reading).toMatchObject({ phase: 'count', counted: [3, 4], lit: 1, inRow: false });
    expect(count(reading)).toMatchObject({ phase: 'write', say: ['help-shape'] });
  });

  test('the written digit moves into the row, Timo reads all of it, then praises', () => {
    const moving = play(startTask(task), ...five);
    expect(moving).toMatchObject({ phase: 'move', inRow: true, say: [] });
    expect(moving.lines).toHaveLength(2);
    expect(play(moving, { type: 'counted' }, { type: 'shown' }, ...five)).toBe(moving);
    const reading = play(moving, { type: 'moved' });
    expect(reading).toMatchObject({ phase: 'count', counted: [3, 4, 5, 6, 7], lit: 1 });
    expect(play(reading, { type: 'moved' })).toBe(reading);
    expect(count(reading)).toMatchObject({ phase: 'done', inRow: true, say: ['how-many-5'] });
  });

  test('a digit drawn together moves into the row too', () => {
    const together = fourMisses(startTask(task));
    expect(together).toMatchObject({ phase: 'together', say: ['help-together'] });
    const moving = play(together, { type: 'shown' }, right(5, 1));
    expect(moving).toMatchObject({ phase: 'move', inRow: true });
    expect(count(play(moving, { type: 'moved' })).phase).toBe('done');
  });

  test('the next round starts with the new digit back on the card', () => {
    const next = whichMissingTask({ row: [0, 1, 2, 3, 4], missing: 1 });
    const done = count(play(startTask(task), ...five, { type: 'moved' }));
    expect(play(done, { type: 'start', task: next })).toEqual(startTask(next));
  });
});

describe('with a letter that Timo says', () => {
  const letter = (id: string) => letters.find((one) => one.id === id)!;
  const start = (id: string) => startTask(listenWriteTask(letter(id)));
  const line = (id: string, stroke = 0): RoundEvent => ({
    type: 'line',
    line: pathToPoints(letter(id).strokes[stroke].path),
  });

  test('a round asks to write and plays the sound, without help', () => {
    const round = start('O');
    expect(round.phase).toBe('write');
    expect(round.say).toEqual(['listen-write', 'sound-o']);
  });

  test('the sound can be played again, each time as a new list', () => {
    const again = play(start('O'), { type: 'again' });
    expect(again).toMatchObject({ phase: 'write', say: ['sound-o'] });
    expect(play(again, { type: 'again' }).say).not.toBe(again.say);
  });

  test('it is not played again while Timo draws or when the letter is written', () => {
    const replay = play(start('O'), wrong, wrong, wrong);
    expect(replay.phase).toBe('replay');
    expect(play(replay, { type: 'again' })).toBe(replay);
    const done = play(start('O'), line('O'));
    expect(play(done, { type: 'again' })).toBe(done);
  });

  test('the games with numbers have no sound to play again', () => {
    const round = startRound(3);
    expect(play(round, { type: 'again' })).toBe(round);
  });

  test('a letter written right gets its sentence', () => {
    const done = play(start('O'), line('O'));
    expect(done).toMatchObject({ phase: 'done', say: ['word-oko'] });
  });

  test('an O may be started at the top', () => {
    const loop = pathToPoints(letter('O').strokes[0].path).slice(1);
    const top = loop.findIndex(({ y }) => y === Math.min(...loop.map((point) => point.y)));
    const fromTop = [...loop.slice(top), ...loop.slice(0, top + 1)];
    expect(play(start('O'), { type: 'line', line: fromTop }).phase).toBe('done');
    // And in the other direction.
    expect(play(start('O'), { type: 'line', line: fromTop.reverse() }).phase).toBe('done');
  });

  test('a U may be written in any of its ways', () => {
    const { strokes, otherWays } = letter('U');
    for (const way of [strokes, ...otherWays!]) {
      const lines = way.map(({ path }) => pathToPoints(path));
      const done = play(start('U'), ...lines.map((line) => ({ type: 'line', line }) as const));
      expect(done).toMatchObject({ phase: 'done', say: ['word-uho'], lines });
    }
  });

  test('a U in two lines goes by the card of the game, and off the card it stays one line', () => {
    const [first, second] = letter('U').otherWays![0].map(({ path }) =>
      pathToPoints(path).map(({ x, y }) => ({ x: x + 80, y })),
    );
    const card = { left: -88, right: 188, top: -24, bottom: 124 };
    const wide = [first, second].map((line) => ({ type: 'line', line, card }) as const);
    expect(play(start('U'), ...wide)).toMatchObject({ phase: 'done', lines: [first, second] });

    const off: RoundEvent = { type: 'line', line: first };
    const together = play(start('U'), off, off, off, off, { type: 'shown' }, off);
    expect(together).toMatchObject({ phase: 'together', glyph: letter('U') });
    const done = play(together, { type: 'shown' });
    expect(done).toMatchObject({ phase: 'done', lines: [expect.anything()] });
  });

  describe('written smaller and to the side', () => {
    const PLACE = { x: 30, y: 5, scale: 0.75 };
    const small = (id: string, stroke: number): RoundEvent => ({
      type: 'line',
      line: pathToPoints(letter(id).strokes[stroke].path).map(({ x, y }) => ({
        x: PLACE.x + x * PLACE.scale,
        y: PLACE.y + y * PLACE.scale,
      })),
    });

    test.each(['O', 'S', 'T', 'A'])('%s is accepted', (id) => {
      const lines = letter(id).strokes.map((_, stroke) => small(id, stroke));
      const done = play(start(id), ...lines);
      expect(done).toMatchObject({ phase: 'done' });
      expect(done.lines).toHaveLength(lines.length);
    });

    test('after a miss the help is where the child wrote', () => {
      const missed = play(start('A'), small('A', 0), wrong, wrong);
      expect(missed.phase).toBe('write');
      expect(missed.shown).toMatchObject({ stroke: 1, misses: 2 });
      expect(missed.places[0].scale).toBeCloseTo(PLACE.scale);
      expect(missed.places[0].x).toBeCloseTo(PLACE.x);
      expect(missed.places[0].y).toBeCloseTo(PLACE.y);
    });
  });

  test('after a miss the child tries again at once, because there is nothing to count', () => {
    const first = play(start('O'), wrong);
    expect(first).toMatchObject({ phase: 'write', say: ['help-shape'], lines: [] });
    expect(play(first, wrong)).toMatchObject({ phase: 'write', say: ['help-start'], lines: [] });
  });

  test('Timo draws after three misses, and after four they draw together', () => {
    const third = play(start('O'), wrong, wrong, wrong);
    expect(third).toMatchObject({ phase: 'replay', say: [] });
    const together = play(third, { type: 'shown' }, wrong);
    expect(together).toMatchObject({ phase: 'together', say: ['help-together'] });
    const done = play(together, { type: 'shown' });
    expect(done).toMatchObject({ phase: 'done', say: ['word-oko'] });
  });

  test('"one more line" is said only before the last one', () => {
    const together = play(start('E'), wrong, wrong, wrong, { type: 'shown' }, wrong);
    const second = play(together, { type: 'shown' }); // E has four lines
    expect(second).toMatchObject({ phase: 'write', say: ['your-turn'] });
    expect(play(second, line('E', 1), line('E', 2)).say).toEqual(['one-more']);
  });
});

describe('a line that is no miss', () => {
  const shifted = (value: number, dx: number): RoundEvent => ({
    type: 'line',
    line: pathToPoints(digit(value).strokes[0].path).map(({ x, y }) => ({ x: x + dx, y })),
  });

  test('a touch changes nothing', () => {
    const start = startRound(4);
    const touch = [
      { x: 50, y: 50 },
      { x: 53, y: 53 },
    ];
    expect(play(start, { type: 'line', line: touch })).toBe(start);
  });

  test('a digit that would leave the card is tried again, without counting', () => {
    const again = play(startRound(4), shifted(4, 75));
    expect(again).toEqual({ ...startRound(4), offCard: true, say: ['help-shape'] });
  });

  test('from the second in a row on it is a miss, so the dot comes in the end', () => {
    const off = shifted(4, 75);
    const second = count(play(startRound(4), off, off));
    expect(second).toMatchObject({ phase: 'write', shown: { misses: 1 }, say: ['help-shape'] });
    const third = count(play(second, off));
    expect(third).toMatchObject({ phase: 'write', shown: { misses: 2 }, say: ['help-start'] });
  });

  test('a 4 in one go is done, with one line of ink for each stroke', () => {
    const [bent, down] = digit(4).strokes.map(({ path }) => pathToPoints(path));
    const line = [...bent.reverse(), ...down];
    const done = play(startRound(4), { type: 'line', line });
    expect(done).toMatchObject({ phase: 'done', say: ['how-many-4'], lines: [line, []] });
  });
});
