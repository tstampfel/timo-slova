import type { Glyph, LessonEvent, LessonState, Reaction } from '../types';
import { next, startLesson, strokesDone } from './lesson';

const demoDone: LessonEvent = { type: 'DEMO_DONE' };
const good: LessonEvent = { type: 'STROKE', result: { ok: true } };
const miss: LessonEvent = { type: 'STROKE', result: { ok: false, why: 'shape' } };

function glyph(id: string, strokeCount: number): Glyph {
  return {
    id,
    kind: /\d/.test(id) ? 'digit' : 'letter',
    sound: '',
    strokes: Array.from({ length: strokeCount }, () => ({ path: 'M0 0 L0 100' })),
    words: [],
  };
}

function play(state: LessonState, events: LessonEvent[]) {
  const reactions: Reaction[] = [];
  for (const event of events) {
    const result = next(state, event);
    state = result.state;
    reactions.push(result.reaction);
  }
  return { state, reactions, last: reactions[reactions.length - 1] };
}

const times = (count: number, event: LessonEvent) => Array<LessonEvent>(count).fill(event);

test('a lesson starts at watch with one 0 per stroke', () => {
  expect(startLesson(glyph('T', 2))).toEqual({
    glyph: 'T',
    step: 'watch',
    stroke: 0,
    misses: 0,
    missesPerStroke: [0, 0],
    done: false,
  });
});

test('a lesson can start at help, and then has only the last two steps', () => {
  const start = startLesson(glyph('1', 1), 'help');
  expect(start).toMatchObject({ step: 'help', stroke: 0, done: false });
  const alone = next(start, good).state;
  expect(alone).toMatchObject({ step: 'alone', done: false });
  expect(next(alone, good).state.done).toBe(true);
});

test.each(['T', '4'])('a perfect lesson for %s goes through every step stroke by stroke', (id) => {
  let state = startLesson(glyph(id, 2));
  const seen: string[] = [];
  for (const event of [demoDone, ...times(6, good)]) {
    state = next(state, event).state;
    seen.push(`${state.step} ${state.stroke} ${state.done}`);
  }
  expect(seen).toEqual([
    'trace 0 false',
    'trace 1 false',
    'help 0 false',
    'help 1 false',
    'alone 0 false',
    'alone 1 false',
    'alone 1 true',
  ]);
  expect(state.missesPerStroke).toEqual([0, 0]);
});

test('only the 2nd miss replays the stroke, and the child stays on it', () => {
  const { state, reactions } = play(startLesson(glyph('T', 2)), [demoDone, ...times(3, miss)]);
  expect(reactions.map((r) => r.replayStroke ?? false)).toEqual([false, false, true, false]);
  expect(reactions.some((r) => r.drawTogether)).toBe(false);
  expect(state).toMatchObject({ step: 'trace', stroke: 0, misses: 3, missesPerStroke: [3, 0] });
});

test('the 4th miss draws the stroke together and moves on to the next one', () => {
  const { state, last } = play(startLesson(glyph('T', 2)), [demoDone, ...times(4, miss)]);
  expect(last.drawTogether).toBe(true);
  expect(state).toMatchObject({ step: 'trace', stroke: 1, misses: 0, missesPerStroke: [4, 0] });
});

test('the 4th miss on the last stroke of a step moves on to the next step', () => {
  const { state } = play(startLesson(glyph('T', 2)), [demoDone, good, ...times(4, miss)]);
  expect(state).toMatchObject({ step: 'help', stroke: 0, misses: 0, missesPerStroke: [0, 4] });
});

test('the 4th miss on the very last stroke still finishes the lesson', () => {
  const { state, last } = play(startLesson(glyph('I', 1)), [
    demoDone,
    good,
    good,
    ...times(4, miss),
  ]);
  expect(state).toMatchObject({ done: true, missesPerStroke: [4] });
  expect(last.drawTogether).toBe(true);
});

test('missesPerStroke keeps the highest count, while misses starts again after a good stroke', () => {
  const { state } = play(startLesson(glyph('I', 1)), [demoDone, miss, miss, miss, good, miss]);
  expect(state).toMatchObject({ step: 'help', misses: 1, missesPerStroke: [3] });
});

test('strokes during watch, a finished replay and events after the end change nothing', () => {
  const start = startLesson(glyph('I', 1));
  expect(play(start, [good, miss]).state).toEqual(start);

  const replaying = play(start, [demoDone, miss, miss]).state;
  expect(next(replaying, demoDone).state).toEqual(replaying);

  const finished = play(start, [demoDone, good, good, good]).state;
  expect(finished.done).toBe(true);
  expect(play(finished, [good, miss, demoDone]).state).toEqual(finished);
});

test('next does not change the state it is given', () => {
  const state = play(startLesson(glyph('T', 2)), [demoDone]).state;
  const copy = structuredClone(state);
  next(state, miss);
  expect(state).toEqual(copy);
});

describe('writing alone', () => {
  const alone = (strokes = 2) => ({ ...startLesson(glyph('T', strokes)), step: 'alone' as const });

  test('only the 3rd miss replays the stroke, and the 4th draws it together', () => {
    const { reactions } = play(alone(), times(4, miss));
    expect(reactions.map(({ replayStroke = false }) => replayStroke)).toEqual([
      ...[false, false, true, false],
    ]);
    expect(reactions.map(({ drawTogether = false }) => drawTogether)).toEqual([
      ...[false, false, false, true],
    ]);
  });

  test.each([
    [1, 0],
    [2, 1],
    [3, 2],
    [4, 4], // drawn together: that makes the letter hard
  ])('%i misses are counted as %i', (misses, counted) => {
    expect(play(alone(), times(misses, miss)).state.missesPerStroke).toEqual([counted, 0]);
  });

  test('a good stroke sets the misses back, and an earlier step keeps its higher count', () => {
    const { state } = play(alone(), [miss, miss, good, miss]);
    expect(state).toMatchObject({ stroke: 1, misses: 1, missesPerStroke: [1, 0] });
    const before = { ...alone(), missesPerStroke: [3, 0] };
    expect(play(before, [miss, miss]).state.missesPerStroke).toEqual([3, 0]);
  });

  test('one line can finish several strokes, with the reaction to the last one', () => {
    const some = strokesDone(alone(4), 3);
    expect(some.state).toMatchObject({ stroke: 3, misses: 0, done: false });
    expect(some.reaction.say).toEqual(['one-more']);
    const all = strokesDone(alone(4), 4);
    expect(all.state.done).toBe(true);
    expect(all.reaction.effect).toBe('comeAlive');
  });
});
