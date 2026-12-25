import { letters } from '../../content/letters';
import { words } from '../../content/words';
import { takesInk } from '../lesson/scene';
import { pathToPoints } from '../strokes/path';
import type { SceneEvent } from '../lesson/scene';
import { allWritten, isOver, nextWordState, startWord, type WordState } from './wordState';

const TATA = words.find(({ id }) => id === 'TATA')!;
const TIMO = words.find(({ id }) => id === 'TIMO')!;
const shown: SceneEvent = { type: 'shown' };
const listen: SceneEvent = { type: 'listen' };
const pauseOver: SceneEvent = { type: 'pauseOver' };
const bad: SceneEvent = {
  type: 'line',
  line: [
    { x: 0, y: 200 },
    { x: 100, y: 200 },
  ],
};

const after = (state: WordState, ...events: SceneEvent[]) => events.reduce(nextWordState, state);
const good = ({ scene: { glyph, lesson } }: WordState): SceneEvent => ({
  type: 'line',
  line: pathToPoints(glyph.strokes[lesson.stroke].path),
});
const stroke = (state: WordState) => after(state, good(state));

function writeLetter(state: WordState) {
  while (state.scene.busy !== 'finished') state = stroke(state);
  return state;
}
function writeLetters(state: WordState, count: number) {
  for (let i = 0; i < count; i++) state = after(writeLetter(state), pauseOver);
  return state;
}

test('starts at once with an empty card for the first letter', () => {
  const start = startWord(TATA, letters);
  expect(start.scene.glyph.id).toBe('T');
  expect(start.scene.shown.step).toBe('alone');
  expect(start.scene.say).toEqual(['magic-tata-start']);
  expect(takesInk(start.scene)).toBe(true);
  expect(start.written).toEqual([]);
});

test('a finished letter keeps its ink, is cheered with its sound, and stays for a moment', () => {
  const first = stroke(startWord(TATA, letters));
  expect(first.written).toEqual([]);
  const state = stroke(first);
  expect(state.written).toHaveLength(1);
  expect(state.written[0]).toHaveLength(2); // the two strokes of T
  expect(state.scene).toMatchObject({ busy: 'finished', mood: 'cheer', say: ['sound-t'] });
  expect(takesInk(state.scene)).toBe(false);
});

test('then the next letter begins empty, and nothing new is said over the sound', () => {
  const finished = writeLetter(startWord(TATA, letters));
  const next = after(finished, pauseOver);
  expect(next.scene.glyph.id).toBe('A');
  expect(next.scene.lines).toEqual([]);
  expect(next.scene.say).toBe(finished.scene.say); // the same list is not said again
  expect(takesInk(next.scene)).toBe(true);
});

test('the word is over after its last letter, which is cheered like the others', () => {
  const third = writeLetters(startWord(TATA, letters), 3);
  expect(allWritten(third)).toBe(false);
  const last = writeLetter(third);
  expect(last.written).toHaveLength(4);
  expect(last.scene.say).toEqual(['sound-a']);
  expect([allWritten(last), isOver(last)]).toEqual([true, false]);
  const over = after(last, pauseOver);
  expect(isOver(over)).toBe(true);
  expect(after(over, good(over), pauseOver, shown)).toEqual(over);
});

test('no letter turns into its own picture word', () => {
  let state = startWord(TIMO, letters);
  while (!isOver(state)) {
    state = writeLetter(state);
    expect(state.scene.say.filter((id) => id.startsWith('word-'))).toEqual([]);
    state = after(state, pauseOver);
  }
  expect(state.written).toHaveLength(4);
});

test('misses bring help as in the lesson, and a stroke drawn together counts', () => {
  let state = after(startWord(TATA, letters), bad);
  expect(state.scene.lesson.misses).toBe(1);
  state = after(state, bad);
  expect(state.scene).toMatchObject({ busy: null, shown: { misses: 2 }, say: ['help-start'] });
  state = after(state, bad);
  expect(state.scene.busy).toBe('replay');
  state = after(state, shown, bad);
  expect(state.scene.busy).toBe('together');
  state = after(state, shown);
  expect(state.scene).toMatchObject({ busy: null, lesson: { stroke: 1 } });
  expect(state.scene.lines).toHaveLength(1);
});

test('a letter is finished only when Timo has drawn its last stroke with the child', () => {
  let state = after(stroke(startWord(TATA, letters)), bad, bad, bad, shown, bad);
  expect(state.scene).toMatchObject({ busy: 'together', lesson: { done: true } });
  expect(state.written).toEqual([]);
  state = after(state, shown);
  expect(state.written[0]).toHaveLength(2);
  expect(state.scene).toMatchObject({ busy: 'finished', say: ['sound-t'] });
});

test('the speaker says the word to write again, and changes nothing else', () => {
  const missed = after(stroke(startWord(TATA, letters)), bad);
  const heard = after(missed, listen);
  expect(heard.scene.say).toEqual(['magic-tata-start']);
  expect(heard).toEqual({ ...missed, scene: { ...missed.scene, say: heard.scene.say } });
  expect(after(heard, listen).scene.say).not.toBe(heard.scene.say); // a new list is said again
});

test('the speaker does nothing while the card takes no ink', () => {
  const start = startWord(TATA, letters);
  const replay = after(start, bad, bad, bad);
  const together = after(replay, shown, bad);
  const finished = writeLetter(start);
  const over = after(writeLetter(writeLetters(start, 3)), pauseOver);
  expect([replay, together, finished].map(({ scene }) => scene.busy)).toEqual([
    'replay',
    'together',
    'finished',
  ]);
  for (const state of [replay, together, finished, over]) expect(after(state, listen)).toBe(state);
});

test('each letter has its own place', () => {
  const moved = (state: WordState, dx: number): SceneEvent => {
    const event = good(state);
    if (event.type !== 'line') return event;
    return { type: 'line', line: event.line.map(({ x, y }) => ({ x: x + dx, y })) };
  };
  let state = startWord(TATA, letters);
  for (const dx of [30, -30]) {
    while (state.scene.busy !== 'finished') {
      state = after(state, moved(state, dx));
      expect(state.scene.lesson.misses).toBe(0);
      expect(state.scene.places[0].x).toBeCloseTo(dx);
    }
    state = after(state, pauseOver);
    expect(state.scene.places[0]).toEqual({ x: 0, y: 0, scale: 1 });
  }
  expect(state.written).toHaveLength(2);
});

test.each(words)('$id can be written with each letter at its own place and size', (word) => {
  let state = startWord(word, letters);
  word.glyphs.forEach((_, i) => {
    const [dx, size] = i % 2 ? [-20, 0.8] : [20, 1.1];
    const at = (n: number) => 50 + (n - 50) * size;
    const drawn = state.scene.glyph.strokes.map(({ path }) =>
      pathToPoints(path).map(({ x, y }) => ({ x: at(x) + dx, y: at(y) })),
    );
    state = drawn.reduce((now, line) => after(now, { type: 'line', line }), state);
    expect(state.written[i]).toEqual(drawn); // no miss, and the ink stays where it was written
    state = after(state, pauseOver);
  });
  expect(isOver(state)).toBe(true);
});

// Only the free check lets this pass: far away, small, and each line from its end to its start.
test.each(words)('$id can be written far to the side, with every line backwards', (word) => {
  let state = startWord(word, letters);
  word.glyphs.forEach((_, i) => {
    const drawn = state.scene.glyph.strokes.map(({ path }) =>
      pathToPoints(path)
        .map(({ x, y }) => ({ x: (i % 2 ? -30 : 60) + x * 0.7, y: 30 + y * 0.7 }))
        .reverse(),
    );
    state = drawn.reduce((now, line) => after(now, { type: 'line', line }), state);
    expect(state.written[i]).toEqual(drawn);
    state = after(state, pauseOver);
  });
  expect(isOver(state)).toBe(true);
});

test.each(words)('in $id each letter gets the help of writing alone', (word) => {
  let state = startWord(word, letters);
  word.glyphs.forEach(() => {
    state = after(state, bad);
    expect(state.scene).toMatchObject({ busy: null, shown: { misses: 1 }, say: ['help-shape'] });
    state = after(state, bad);
    expect(state.scene).toMatchObject({ busy: null, shown: { misses: 2 }, say: ['help-start'] });
    state = after(state, bad);
    expect(state.scene).toMatchObject({ busy: 'replay', shown: { misses: 3 } });
    state = after(state, shown, bad);
    expect(state.scene.busy).toBe('together');
    state = after(writeLetter(after(state, shown)), pauseOver);
  });
  expect(isOver(state)).toBe(true);
});

test('a letter in one go is written, and the next one begins', () => {
  const krava = words.find(({ id }) => id === 'KRAVA')!;
  const state = writeLetters(startWord(krava, letters), 3);
  const [down, up] = state.scene.glyph.strokes.map(({ path }) => pathToPoints(path));
  const line = [...down, ...up.reverse()];
  const next = after(state, { type: 'line', line });
  expect(next.written[3]).toEqual([line, []]);
  expect(after(next, pauseOver).scene.glyph.id).toBe('A');
});

test.each(['AUTO', 'VUK'])('%s: the U may be written in any of its ways', (id) => {
  const word = words.find((one) => one.id === id)!;
  const start = writeLetters(startWord(word, letters), word.glyphs.indexOf('U'));
  const { strokes, otherWays } = start.scene.glyph;
  for (const way of [strokes, ...otherWays!]) {
    const lines = way.map(({ path }) => pathToPoints(path));
    const written = after(start, ...lines.map((line) => ({ type: 'line', line }) as const));
    expect(written.written.at(-1)).toEqual(lines);
    const next = after(written, pauseOver);
    expect(next.scene.glyph.id).toBe(word.glyphs[word.glyphs.indexOf('U') + 1]);
    expect(isOver(writeLetters(next, word.glyphs.length - next.written.length))).toBe(true);
  }
});
