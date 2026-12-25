import type { LessonEvent, LessonState, Reaction, StrokeResult } from '../types';
import { next } from './lesson';

type Why = Extract<StrokeResult, { ok: false }>['why'];

const demoDone: LessonEvent = { type: 'DEMO_DONE' };
const good: LessonEvent = { type: 'STROKE', result: { ok: true } };
const miss = (why: Why): LessonEvent => ({ type: 'STROKE', result: { ok: false, why } });

function react(at: Partial<LessonState>, event: LessonEvent): Reaction {
  const state: LessonState = {
    glyph: 'M',
    step: 'trace',
    stroke: 0,
    misses: 0,
    missesPerStroke: [0, 0, 0, 0, 0],
    done: false,
    ...at,
  };
  return next(state, event).reaction;
}

test('after the demo Timo says the sound and shows where to start', () => {
  expect(react({ step: 'watch' }, demoDone)).toEqual({
    mood: 'show',
    say: ['glyph-sound', 'step-trace'],
  });
});

test('good strokes get praise in turn, and one-more before the last stroke', () => {
  const praise = [0, 1, 2, 3].map((stroke) => react({ stroke }, good));
  expect(praise.map((r) => r.say)).toEqual([['bravo'], ['great'], ['super'], ['one-more']]);
  expect(praise[0]).toEqual({ mood: 'show', say: ['bravo'], effect: 'sparks' });
});

test('praise starts again for glyphs with 6 or more strokes', () => {
  const missesPerStroke = [0, 0, 0, 0, 0, 0];
  expect(react({ stroke: 3, missesPerStroke }, good).say).toEqual(['bravo']);
});

test.each([
  ['trace', 'step-help'],
  ['help', 'step-alone'],
] as const)('finishing %s cheers and says the sound, then %s', (step, say) => {
  expect(react({ step, stroke: 4 }, good)).toEqual({
    mood: 'cheer',
    say: ['glyph-sound', say],
    effect: 'sparks',
  });
});

test.each(['start', 'direction', 'shape', 'coverage'] as const)(
  'a miss on %s gets encouragement and the matching help',
  (why) => {
    expect(react({}, miss(why))).toEqual({ mood: 'encourage', say: [`help-${why}`] });
    expect(react({ misses: 1 }, miss(why))).toEqual({
      mood: 'show',
      say: [`help-${why}`],
      replayStroke: true,
    });
  },
);

test('the 3rd miss gets encouragement and help, without another replay', () => {
  expect(react({ misses: 2 }, miss('shape'))).toEqual({ mood: 'encourage', say: ['help-shape'] });
});

test('after a replay it is the child’s turn', () => {
  expect(react({ misses: 2 }, demoDone)).toEqual({ mood: 'encourage', say: ['your-turn'] });
});

// No glyph-sound and no step line here: the lesson screen says the new step's line afterwards.
test.each([
  ['trace', 0],
  ['trace', 4],
  ['help', 4],
] as const)('the 4th miss in %s on stroke %i only offers to draw together', (step, stroke) => {
  expect(react({ step, stroke, misses: 3 }, miss('shape'))).toEqual({
    mood: 'encourage',
    say: ['help-together'],
    drawTogether: true,
  });
});

test.each(['M', '3'])('finishing %s says the sound and comes alive', (glyph) => {
  expect(react({ glyph, step: 'alone', stroke: 4 }, good)).toEqual({
    mood: 'cheer',
    say: ['glyph-sound', 'letter-done'],
    effect: 'comeAlive',
  });
});

test('finishing with the 4th miss has the same ending, but only offers to draw together', () => {
  expect(react({ step: 'alone', stroke: 4, misses: 3 }, miss('shape'))).toEqual({
    mood: 'cheer',
    say: ['help-together'],
    drawTogether: true,
    effect: 'comeAlive',
  });
});

test('the same state and event always give the same reaction', () => {
  for (const stroke of [0, 1, 2, 3, 4]) {
    for (const event of [demoDone, good, miss('start')]) {
      const first = react({ stroke }, event);
      for (let i = 0; i < 20; i++) expect(react({ stroke }, event)).toEqual(first);
    }
  }
});

test('ignored events are silent', () => {
  expect(react({ step: 'watch' }, good)).toEqual({ mood: 'show' });
  expect(react({ step: 'alone', stroke: 4, done: true }, good)).toEqual({ mood: 'cheer' });
});

test('alone the first miss gets a friendly "try again", and then there is a dot to start from', () => {
  const say = [0, 1, 2].map((misses) => react({ step: 'alone', misses }, miss('direction')).say);
  expect(say).toEqual([['help-shape'], ['help-start'], ['help-start']]);
});
