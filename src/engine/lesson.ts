import type { Glyph, LessonEvent, LessonState, Reaction, Step } from '../types';
import { reactionFor } from './reactions';

const STEPS: Step[] = ['watch', 'trace', 'help', 'alone'];
const MISSES_TO_REPLAY = 2;
const MISSES_TO_REPLAY_ALONE = 3; // there the 1st miss brings no help, and the 2nd the dot
const MISSES_TO_DRAW_TOGETHER = 4;

/** The digits of 10 start later than watch: the child knows them already. */
export function startLesson(glyph: Glyph, step: Step = 'watch'): LessonState {
  return {
    glyph: glyph.id,
    step,
    stroke: 0,
    misses: 0,
    missesPerStroke: glyph.strokes.map(() => 0),
    done: false,
  };
}

export function next(
  state: LessonState,
  event: LessonEvent,
): { state: LessonState; reaction: Reaction } {
  if (state.done) return { state, reaction: reactionFor({ type: 'ignored' }, state) };

  if (event.type === 'DEMO_DONE') {
    // Outside watch, a demo is the replay after a miss: the child tries the same stroke again.
    if (state.step !== 'watch') {
      return { state, reaction: reactionFor({ type: 'replayDone' }, state) };
    }
    const traced: LessonState = { ...state, step: 'trace', stroke: 0, misses: 0 };
    return { state: traced, reaction: reactionFor({ type: 'demoDone' }, traced) };
  }

  if (state.step === 'watch') return { state, reaction: reactionFor({ type: 'ignored' }, state) };

  if (event.result.ok) {
    const moved = moveOn(state);
    return { state: moved, reaction: reactionFor({ type: 'strokeDone' }, moved) };
  }

  const misses = state.misses + 1;
  const alone = state.step === 'alone';
  // Writing alone, a first miss is not counted. A stroke drawn together always is, in full.
  const counted = alone && misses < MISSES_TO_DRAW_TOGETHER ? misses - 1 : misses;
  const missed: LessonState = {
    ...state,
    misses,
    missesPerStroke: state.missesPerStroke.map((count, i) =>
      i === state.stroke ? Math.max(count, counted) : count,
    ),
  };
  if (misses < MISSES_TO_DRAW_TOGETHER) {
    const replay = misses === (alone ? MISSES_TO_REPLAY_ALONE : MISSES_TO_REPLAY);
    const { why } = event.result;
    return { state: missed, reaction: reactionFor({ type: 'miss', why, replay }, missed) };
  }
  const moved = moveOn(missed);
  return { state: moved, reaction: reactionFor({ type: 'drawTogether' }, moved) };
}

/** One line of the child was right, and has written this many strokes. */
export function strokesDone(state: LessonState, count: number) {
  let done = next(state, { type: 'STROKE', result: { ok: true } });
  for (let i = 1; i < count; i++) {
    done = next(done.state, { type: 'STROKE', result: { ok: true } });
  }
  return done;
}

function moveOn(state: LessonState): LessonState {
  if (state.stroke + 1 < state.missesPerStroke.length) {
    return { ...state, stroke: state.stroke + 1, misses: 0 };
  }
  if (state.step === 'alone') return { ...state, misses: 0, done: true };
  return { ...state, step: STEPS[STEPS.indexOf(state.step) + 1], stroke: 0, misses: 0 };
}
