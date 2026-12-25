import { letters } from '../../content/letters';
import { digits } from '../../content/numbers';
import { voiceLines } from '../../content/voice-lines';
import { checkStroke } from '../strokes/checkStroke';
import { pathToPoints } from '../strokes/path';
import type { Glyph, Point } from '../types';
import {
  nextScene,
  placeOfHelp,
  type Scene,
  type SceneEvent,
  startScene,
  takesInk,
  wordLine,
} from './scene';

const glyph = (id: string): Glyph => [...letters, ...digits].find((one) => one.id === id)!;
const shown: SceneEvent = { type: 'shown' };
const pauseOver: SceneEvent = { type: 'pauseOver' };
const listen: SceneEvent = { type: 'listen' };
const sayWord: SceneEvent = { type: 'sayWord' };

const after = (scene: Scene, ...events: SceneEvent[]) => events.reduce(nextScene, scene);

/** The line for the stroke that is expected now. */
const good = ({ glyph: { strokes }, lesson }: Scene): SceneEvent => ({
  type: 'line',
  line: pathToPoints(strokes[lesson.stroke].path),
});
const bad: SceneEvent = {
  type: 'line',
  line: [
    { x: 0, y: 200 },
    { x: 100, y: 200 },
  ],
};
const miss = (scene: Scene, times: number) => {
  for (let i = 0; i < times; i++) {
    scene = after(scene, bad);
    if (scene.busy === 'replay') scene = after(scene, shown);
  }
  return scene;
};
const write = (scene: Scene) => after(scene, good(scene));

/** T or I at the first stroke of a step, everything before it written well. */
function at(id: string, step: 'trace' | 'help' | 'alone'): Scene {
  let scene = after(startScene(glyph(id)), shown);
  while (scene.shown.step !== step) scene = after(write(scene), pauseOver);
  return scene;
}

test('the lesson starts with Timo drawing, and the child cannot', () => {
  const start = startScene(glyph('T'));
  expect(start).toMatchObject({ busy: 'demo', say: ['step-watch'], lines: [] });
  expect(takesInk(start)).toBe(false);
  expect(after(start, good(start))).toBe(start);

  const trace = after(start, shown);
  expect(trace.shown.step).toBe('trace');
  expect(trace.say).toEqual(['glyph-sound', 'step-trace']);
  expect(takesInk(trace)).toBe(true);
});

test('a lesson that starts at help says the glyph and the step, and the child can write', () => {
  const start = startScene(glyph('1'), 'help');
  expect(start).toMatchObject({ busy: null, say: ['glyph-sound', 'step-help'] });
  expect(takesInk(start)).toBe(true);
  const end = write(after(write(start), pauseOver));
  expect(end).toMatchObject({ lesson: { done: true }, say: ['glyph-sound', 'letter-done'] });
});

test.each([
  ['I', ['glyph-sound', 'letter-done', 'word-iglu']],
  ['T', ['glyph-sound', 'letter-done', 'word-torta']],
  ['O', ['glyph-sound', 'letter-done', 'word-oko']],
  ['4', ['glyph-sound', 'letter-done']], // a digit has no word
])('%s goes through all four steps to the end', (id, say) => {
  let scene = startScene(glyph(id));
  const steps = [scene.shown.step];
  scene = after(scene, shown);
  while (!scene.lesson.done) {
    if (steps.at(-1) !== scene.shown.step) steps.push(scene.shown.step);
    scene = after(write(scene), pauseOver);
  }
  expect(steps).toEqual(['watch', 'trace', 'help', 'alone']);
  expect(scene).toMatchObject({ mood: 'cheer', say, busy: null });
  expect(scene.lines).toHaveLength(glyph(id).strokes.length);
  expect(takesInk(scene)).toBe(false);
});

test('an accepted stroke stays while the next one is written', () => {
  const scene = write(at('T', 'trace'));
  expect(scene.lines).toHaveLength(1);
  expect(scene.shown).toMatchObject({ step: 'trace', stroke: 1 });
  expect(takesInk(scene)).toBe(true);
});

test('the finished letter stays on the card for a moment, without taking ink', () => {
  const scene = write(at('I', 'trace'));
  expect(scene).toMatchObject({ busy: 'finished', shown: { step: 'trace' } });
  expect(scene.lines).toHaveLength(1);
  expect(scene.say).toEqual(['glyph-sound', 'step-help']);
  expect(after(scene, good(scene))).toBe(scene);

  const next = after(scene, pauseOver);
  expect(next).toMatchObject({ busy: null, lines: [], shown: { step: 'help' } });
  expect(next.say).toBe(scene.say); // not said again
});

test('a miss leaves no line and gets help', () => {
  const scene = after(at('T', 'trace'), bad);
  expect(scene).toMatchObject({ lines: [], busy: null, mood: 'encourage' });
  expect(scene.say).toEqual(['help-start']);
  expect(scene.shown.misses).toBe(1);
});

test('after 2 misses Timo shows the stroke, then it is the child’s turn', () => {
  const replay = after(miss(at('T', 'help'), 1), bad);
  expect(replay).toMatchObject({ busy: 'replay', shown: { step: 'help', stroke: 0 } });
  expect(after(replay, good(replay))).toBe(replay);
  expect(after(replay, listen)).toBe(replay);

  const turn = after(replay, shown);
  expect(turn).toMatchObject({ busy: null, say: ['your-turn'], shown: { stroke: 0, misses: 2 } });
});

test('after 4 misses they draw it together, and the stroke stays', () => {
  const together = miss(at('T', 'trace'), 4);
  expect(together).toMatchObject({ busy: 'together', say: ['help-together'], lines: [] });
  expect(together.shown.stroke).toBe(0); // the stroke Timo draws
  expect(after(together, good(together))).toBe(together);

  const next = after(together, shown);
  expect(next).toMatchObject({ busy: null, shown: { step: 'trace', stroke: 1 } });
  expect(next.lines).toEqual([pathToPoints(glyph('T').strokes[0].path)]);
  expect(next.say).toBe(together.say); // nothing new to say
});

test('drawing the last stroke of a step together ends with the line of the new step', () => {
  const scene = after(miss(at('I', 'help'), 4), shown);
  expect(scene).toMatchObject({ busy: 'finished', say: ['step-alone'], shown: { step: 'help' } });
  expect(after(scene, pauseOver)).toMatchObject({ busy: null, shown: { step: 'alone' } });
});

test('when the last stroke is drawn together, the ending waits for the drawing', () => {
  const together = miss(at('I', 'alone'), 4);
  expect(together.lesson).toMatchObject({ done: true, missesPerStroke: [4] });
  expect(together).toMatchObject({ busy: 'together', mood: 'show', say: ['help-together'] });

  const end = after(together, shown);
  const say = ['glyph-sound', 'letter-done', 'word-iglu'];
  expect(end).toMatchObject({ busy: 'finished', mood: 'cheer', say });
  expect(end.lines).toHaveLength(1);
  expect(takesInk(end)).toBe(false);
});

test('the last letter stays for a moment too, and its ink is kept for the picture', () => {
  const written = write(at('I', 'alone'));
  expect(written).toMatchObject({ busy: 'finished', lesson: { done: true } });
  const end = after(written, pauseOver);
  expect(end.busy).toBeNull();
  expect(end.lines).toBe(written.lines);
  expect(end.say).toBe(written.say); // not said again
});

test.each([
  ['IGLU', 'word-iglu'],
  ['MAČKA', 'word-macka'],
  ['ĐAK', 'word-dak'],
])('the line of %s is %s', (word, line) => {
  expect(wordLine(word)).toBe(line);
});

test('the sound can be heard again, also after the end, but not while Timo draws', () => {
  const start = startScene(glyph('O'));
  expect(after(start, listen)).toBe(start);
  const trace = at('O', 'trace');
  expect(after(trace, listen)).toEqual({ ...trace, say: ['glyph-sound'] });
  // Every tap is a new list, so it is said every time.
  expect(after(trace, listen, listen).say).not.toBe(after(trace, listen).say);
});

test('a late tap on the speaker does not cut off the word of the reward', () => {
  const reward = after(write(at('I', 'alone')), pauseOver);
  expect(after(reward, listen)).toBe(reward);
  let digit = at('4', 'alone');
  while (!digit.lesson.done) digit = write(digit);
  expect(after(digit, listen).say).toEqual(['glyph-sound']); // its card keeps the speaker
});

test('the word of the reward can be said again, but nothing else changes', () => {
  const finished = write(at('I', 'alone'));
  expect(after(finished, sayWord)).toBe(finished); // the reward is not open yet
  const reward = after(finished, pauseOver);
  expect(after(reward, sayWord)).toEqual({ ...reward, say: ['word-iglu'] });
  // Every tap is a new list, so it is said every time.
  expect(after(reward, sayWord, sayWord).say).not.toBe(after(reward, sayWord).say);

  const trace = at('I', 'trace');
  expect(after(trace, sayWord)).toBe(trace);
});

test('events that come too late change nothing', () => {
  const scene = at('T', 'trace');
  expect(after(scene, shown)).toBe(scene);
  expect(after(scene, pauseOver)).toBe(scene);
});

test('every line that can be said exists', () => {
  const steps = ['step-watch', 'step-trace', 'step-help', 'step-alone'];
  const sounds = letters.map(({ sound }) => sound);
  const words = letters.map((letter) => wordLine(letter.words[0]));
  const lines = [...steps, ...sounds, ...words];
  expect(Object.keys(voiceLines)).toEqual(expect.arrayContaining(lines));
});

// Lines that must not pass at the chosen tolerance.
const line = (...points: [number, number][]): Point[] => points.map(([x, y]) => ({ x, y }));
test.each<[string, string, number, Point[]]>([
  ['I from the bottom up', 'I', 0, line([50, 100], [50, 0])],
  ['half an I', 'I', 0, line([50, 0], [50, 60])],
  ['a slanted I', 'I', 0, line([50, 0], [90, 100])],
  ['the bar of T from right to left', 'T', 1, line([90, 0], [10, 0])],
  ['the bar of T from the middle', 'T', 1, line([50, 0], [90, 0])],
  ['half the bar of T', 'T', 1, line([10, 0], [50, 0])],
  ['O the other way round', 'O', 0, pathToPoints(letters[2].strokes[0].path).reverse()],
])('%s is a miss', (_, id, stroke, drawn) => {
  let scene = at(id, 'trace');
  if (stroke === 1) scene = write(scene);
  const next = after(scene, { type: 'line', line: drawn });
  expect(next.shown).toMatchObject({ stroke, misses: 1 });
});

test('a clearly wobbly but complete line is right, which it was not at 16', () => {
  const scene = at('I', 'trace');
  const wobbly = line([50, 0], [68, 20], [32, 45], [68, 70], [50, 100]);
  expect(checkStroke(wobbly, scene.glyph.strokes[0], 16).ok).toBe(false);
  expect(after(scene, { type: 'line', line: wobbly }).lines).toEqual([wobbly]);
});

describe('the place of a letter written alone', () => {
  const line = (id: string, stroke: number, dx: number): SceneEvent => ({
    type: 'line',
    line: pathToPoints(glyph(id).strokes[stroke].path).map(({ x, y }) => ({ x: x + dx, y })),
  });

  test('is free, and the ink stays where it was written', () => {
    const first = line('T', 0, 30);
    const scene = after(at('T', 'alone'), first);
    expect(scene.places[0]).toEqual({ x: 30, y: 0, scale: 1 });
    expect(scene.lines).toEqual([first.type === 'line' && first.line]);
    expect(after(scene, line('T', 1, 30)).lesson.done).toBe(true);
    expect(after(scene, line('T', 1, 0)).lesson.misses).toBe(1);
  });

  test.each(['trace', 'help'] as const)('is not free in the step %s', (step) => {
    const start = at('T', step);
    expect(after(start, line('T', 0, 30)).lesson).toMatchObject({ stroke: 0, misses: 1 });
    // Within the tolerance the stroke is right, but the letter does not move with it.
    expect(after(start, line('T', 0, 15)).places[0]).toEqual({ x: 0, y: 0, scale: 1 });
  });

  test('stays free after a miss on the first stroke, with the help at the normal place', () => {
    const missed = miss(at('T', 'alone'), 2);
    expect(missed.places[0]).toEqual({ x: 0, y: 0, scale: 1 });
    expect(after(missed, line('T', 0, 30)).places[0]).toMatchObject({ x: 30 });
  });

  test('is where they draw a later stroke together', () => {
    const together = miss(after(at('T', 'alone'), line('T', 0, 30)), 4);
    expect(together.busy).toBe('together');
    expect(together.places[0]).toMatchObject({ x: 30 });
    const [from, to] = after(together, shown).lines[1];
    expect([from, to]).toEqual([
      { x: 40, y: 0 },
      { x: 120, y: 0 },
    ]);
  });

  // Right before #119, so right for ever.
  test.each([
    ['N', 'M20 0 V85', [1, 2]],
    ['M', 'M20 0 L6.4 85', [1, 2, 3]],
  ])('%s with a first line that ends at 85 is finished without a miss', (id, short, others) => {
    let scene = after(at(id, 'alone'), { type: 'line', line: pathToPoints(short) });
    for (const stroke of others) scene = after(scene, line(id, stroke, 0));
    expect(scene.lesson).toMatchObject({ done: true, misses: 0 });
  });

  test('the help follows the last good line', () => {
    const [stem, slant] = [
      { type: 'line', line: pathToPoints('M20 0 V85') } as const,
      line('N', 1, 0),
    ];
    const scene = after(at('N', 'alone'), stem);
    expect(scene.places[0].scale).toBeCloseTo(0.85);
    expect(after(scene, slant).places[0].scale).toBe(1);
  });

  test('is the normal one after a first stroke drawn together', () => {
    const scene = after(miss(at('T', 'alone'), 4), shown);
    expect(scene.lesson.stroke).toBe(1);
    expect(after(scene, line('T', 1, 0)).lesson.done).toBe(true);
  });
});

describe('the help for a letter written alone', () => {
  const drawn = (line: Point[]): SceneEvent => ({ type: 'line', line });
  const points = (id: string, stroke = 0) => pathToPoints(glyph(id).strokes[stroke].path);

  test('comes only when the child struggles', () => {
    const first = after(at('T', 'alone'), bad);
    expect(first).toMatchObject({ busy: null, shown: { misses: 1 }, say: ['help-shape'] });
    const second = after(first, bad);
    expect(second).toMatchObject({ busy: null, shown: { misses: 2 }, say: ['help-start'] });
    const third = after(second, bad);
    expect(third).toMatchObject({ busy: 'replay', shown: { misses: 3 } });
    expect(after(third, shown, bad).busy).toBe('together');
  });

  test('a good line sets it back', () => {
    const scene = after(miss(at('T', 'alone'), 2), good(at('T', 'alone')));
    expect(scene.shown).toMatchObject({ stroke: 1, misses: 0 });
  });

  test('a touch changes nothing, but in the step trace it is still a miss', () => {
    const touch = drawn(line([50, 50], [53, 53]));
    const scene = at('T', 'alone');
    expect(after(scene, touch)).toBe(scene);
    expect(after(at('T', 'trace'), touch).lesson.misses).toBe(1);
  });

  test('a good line where the letter does not fit is no miss', () => {
    const scene = after(at('T', 'alone'), bad);
    const right = drawn(points('T').map(({ x, y }) => ({ x: x + 80, y })));
    const again = after(scene, right);
    expect(again).toEqual({ ...scene, offCard: true, mood: 'encourage', say: ['help-shape'] });
  });

  test('one line can finish the letter, and the ink keeps a place for every stroke', () => {
    const v = [...points('V'), ...points('V', 1).reverse()];
    const scene = after(at('V', 'alone'), drawn(v));
    expect(scene).toMatchObject({ busy: 'finished', lesson: { done: true }, lines: [v, []] });
  });

  test('in the steps before, each stroke is still drawn by itself and in its direction', () => {
    const v = [...points('V'), ...points('V', 1).reverse()];
    for (const step of ['trace', 'help'] as const) {
      expect(after(at('V', step), drawn(v)).lesson.misses).toBe(1);
      expect(after(at('V', step), drawn(points('V').reverse())).lesson.misses).toBe(1);
    }
  });
});

describe('a U in the two lines of before', () => {
  const drawn = (line: Point[]): SceneEvent => ({ type: 'line', line });
  const points = pathToPoints(glyph('U').strokes[0].path);
  const [first, second] = glyph('U').otherWays![0].map(({ path }) => pathToPoints(path));

  test('is right alone, and its misses are counted for each line', () => {
    const half = after(miss(at('U', 'alone'), 2), drawn(first));
    expect(half).toMatchObject({ busy: null, lines: [first], say: ['one-more'] });
    expect(half.lesson).toMatchObject({ stroke: 1, misses: 0, missesPerStroke: [1, 0] });
    const done = after(half, drawn(second));
    expect(done).toMatchObject({ busy: 'finished', lines: [first, second] });
    expect(done.lesson).toMatchObject({ done: true, missesPerStroke: [1, 0] });
  });

  test('gets the help for its second line, also when they draw it together', () => {
    const missed = miss(after(at('U', 'alone'), drawn(first)), 4);
    expect(missed).toMatchObject({ busy: 'together', shown: { stroke: 1 } });
    const done = after(missed, shown);
    expect(done.lines).toEqual([first, second]);
    expect(done.lesson).toMatchObject({ done: true, missesPerStroke: [0, 4] });
  });

  test('may also end with a line that goes on up, and the misses stay', () => {
    const up = [
      { x: 78, y: 74 },
      { x: 78, y: 0 },
    ];
    const missed = miss(after(at('U', 'alone'), drawn(first)), 2);
    const done = after(missed, drawn(up));
    expect(done).toMatchObject({ busy: 'finished', lines: [first, up] });
    expect(done.lesson).toMatchObject({ done: true, missesPerStroke: [0, 1] });
  });

  test('is a miss in the steps with help', () => {
    for (const step of ['trace', 'help'] as const) {
      expect(after(at('U', step), drawn(first)).lesson.misses).toBe(1);
    }
  });

  test('at a place where it would leave the card it is no miss', () => {
    const scene = at('U', 'alone');
    const far = first.map(({ x, y }) => ({ x: x + 80, y }));
    const once = after(scene, drawn(far));
    expect(once).toEqual({ ...scene, offCard: true, mood: 'encourage', say: ['help-shape'] });
    // On the wider card of a game it fits.
    const card = { left: -88, right: 188, top: -24, bottom: 124 };
    expect(after(scene, { type: 'line', line: far, card }).lesson.stroke).toBe(1);
  });

  test('again and again where it would leave the card, it ends with the U in one line', () => {
    const far = drawn(first.map(({ x, y }) => ({ x: x + 80, y })));
    let scene = after(at('U', 'alone'), far, far);
    expect(scene.lesson).toMatchObject({ stroke: 0, misses: 1, missesPerStroke: [0] });
    scene = after(scene, far, far, shown, far);
    expect(scene).toMatchObject({ busy: 'together', glyph: glyph('U') });
    scene = after(scene, shown);
    expect(scene).toMatchObject({ busy: 'finished', lesson: { done: true, missesPerStroke: [4] } });
    expect(scene.lines).toEqual([points]);
  });

  test('the help near the edge may be followed down, or up from the first line', () => {
    for (const [dx, dy] of [
      [60, 0],
      [0, 30],
      [55, 28],
    ]) {
      const to = (line: Point[]) => line.map(({ x, y }) => ({ x: x + dx, y: y + dy }));
      const half = miss(after(at('U', 'alone'), drawn(to(first))), 2);
      expect(half).toMatchObject({ lesson: { stroke: 1, misses: 2 } });
      const { x, y } = placeOfHelp(half);
      const helped = second.map((p) => ({ x: p.x + x, y: p.y + y }));
      const up = [{ x: 78 + dx, y: 74 + dy }, helped[0]];
      for (const line of [helped, to(second), up]) {
        expect(after(half, drawn(line))).toMatchObject({
          busy: 'finished',
          lines: [to(first), line],
        });
      }
      const together = after(miss(half, 1), bad);
      expect(after(together, shown).lines).toEqual([to(first), helped]);
    }
  });
});

describe('good lines that do not fit on the card', () => {
  const T = pathToPoints(glyph('T').strokes[0].path);
  const far: SceneEvent = { type: 'line', line: T.map(({ x, y }) => ({ x: x + 80, y })) };
  const misses = (...events: SceneEvent[]) => after(at('T', 'alone'), ...events).lesson.misses;

  test('only the first in a row is no miss, so the help comes in the end', () => {
    let scene = at('T', 'alone');
    const seen = [];
    for (let i = 0; i < 5; i++) {
      scene = after(scene, far);
      seen.push([scene.lesson.misses, scene.busy, scene.say[0]]);
      if (scene.busy === 'replay') scene = after(scene, shown);
    }
    expect(seen).toEqual([
      [0, null, 'help-shape'],
      [1, null, 'help-shape'],
      [2, null, 'help-start'],
      [3, 'replay', 'help-start'],
      [0, 'together', 'help-together'], // the engine has moved on to the next line
    ]);
    expect(after(scene, shown).lines).toHaveLength(1);
  });

  test('another miss or a good line ends the row, a touch does not', () => {
    const touch: SceneEvent = { type: 'line', line: [{ x: 50, y: 50 }] };
    expect(misses(far, bad, far)).toBe(1);
    expect(misses(far, touch, far)).toBe(1);
    expect(after(at('T', 'alone'), far, { type: 'line', line: T }).offCard).toBe(false);
  });

  test('the card of the line decides', () => {
    const card = { left: -88, right: 188, top: -24, bottom: 124 };
    const scene = after(at('T', 'alone'), { ...far, card });
    expect(scene).toMatchObject({ lesson: { stroke: 1, misses: 0 }, card });
    expect(placeOfHelp(scene).x).toBeCloseTo(80); // the help needs not move back either
    expect(placeOfHelp({ ...scene, card: at('T', 'alone').card }).x).toBeLessThan(80);
  });
});

test('after a stroke drawn together at the moved place, the next one may go on from there', () => {
  const strokes = glyph('A').strokes.map(({ path }) => pathToPoints(path));
  const moved = strokes[0].map(({ x, y }) => ({ x: x + 60, y }));
  let scene = miss(after(at('A', 'alone'), { type: 'line', line: moved }), 3);
  scene = after(scene, bad);
  expect(scene.busy).toBe('together');
  const help = placeOfHelp(scene);
  expect(help.x).toBeLessThan(50);
  scene = after(scene, shown);
  const bar = strokes[2].map(({ x, y }) => ({ x: x * help.scale + help.x, y: y + help.y }));
  expect(after(scene, { type: 'line', line: bar }).lesson.done).toBe(true);
});
