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

test('after the demo Timo shows where to start', () => {
  expect(react({ step: 'watch' }, demoDone)).toEqual({ mood: 'show', say: 'step-trace' });
});

test('good strokes get praise in turn, and one-more before the last stroke', () => {
  const praise = [0, 1, 2, 3].map((stroke) => react({ stroke }, good));
  expect(praise.map((r) => r.say)).toEqual(['bravo', 'great', 'super', 'one-more']);
  expect(praise[0]).toEqual({ mood: 'show', say: 'bravo', effect: 'sparks' });
});

test.each([
  ['trace', 'step-help'],
  ['help', 'step-alone'],
] as const)('finishing %s cheers and says %s', (step, say) => {
  expect(react({ step, stroke: 4 }, good)).toEqual({ mood: 'cheer', say, effect: 'sparks' });
});

test.each(['start', 'direction', 'shape', 'coverage'] as const)(
  'a miss on %s gets encouragement and the matching help',
  (why) => {
    expect(react({}, miss(why))).toEqual({ mood: 'encourage', say: `help-${why}` });
    expect(react({ misses: 1 }, miss(why))).toEqual({
      mood: 'show',
      say: `help-${why}`,
      replayStroke: true,
    });
  },
);

test('after a replay it is the child’s turn', () => {
  expect(react({ misses: 2 }, demoDone)).toEqual({ mood: 'encourage', say: 'your-turn' });
});

test('the 4th miss offers to draw together', () => {
  expect(react({ misses: 3 }, miss('shape'))).toEqual({
    mood: 'encourage',
    say: 'help-together',
    drawTogether: true,
  });
});

test.each([
  ['M', 'comeAlive'],
  ['DŽ', 'comeAlive'],
  ['3', 'sparks'],
])('finishing %s ends with %s', (glyph, effect) => {
  const end = { glyph, step: 'alone', stroke: 4 } as const;
  expect(react(end, good)).toEqual({ mood: 'cheer', say: 'letter-done', effect });
  expect(react({ ...end, misses: 3 }, miss('shape'))).toEqual({
    mood: 'cheer',
    say: 'help-together',
    drawTogether: true,
    effect,
  });
});

test('ignored events are silent', () => {
  expect(react({ step: 'watch' }, good)).toEqual({ mood: 'show' });
  expect(react({ step: 'alone', stroke: 4, done: true }, good)).toEqual({ mood: 'cheer' });
});
