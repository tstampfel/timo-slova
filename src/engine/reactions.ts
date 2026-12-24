import type { LessonState, Reaction, StrokeResult } from '../types';

export type Moment =
  | { type: 'demoDone' | 'replayDone' | 'strokeDone' | 'drawTogether' | 'ignored' }
  | { type: 'miss'; why: Extract<StrokeResult, { ok: false }>['why']; replay: boolean };

const PRAISE = ['bravo', 'great', 'super'];

// Everything the child sees or hears in a lesson is chosen here.
// `state` is the state after the moment. Voice lines are in content/voice-lines.ts.
export function reactionFor(moment: Moment, state: LessonState): Reaction {
  switch (moment.type) {
    case 'demoDone':
      return { mood: 'show', say: 'step-trace' };
    case 'replayDone':
      return { mood: 'encourage', say: 'your-turn' };
    case 'strokeDone':
      if (state.done) return { mood: 'cheer', say: 'letter-done', effect: endEffect(state) };
      if (state.stroke === 0) return { mood: 'cheer', say: `step-${state.step}`, effect: 'sparks' };
      return { mood: 'show', say: praise(state), effect: 'sparks' };
    case 'miss': {
      const say = `help-${moment.why}`;
      return moment.replay ? { mood: 'show', say, replayStroke: true } : { mood: 'encourage', say };
    }
    case 'drawTogether': {
      const together = { say: 'help-together', drawTogether: true };
      return state.done
        ? { mood: 'cheer', ...together, effect: endEffect(state) }
        : { mood: 'encourage', ...together };
    }
    case 'ignored':
      return { mood: state.done ? 'cheer' : 'show' };
  }
}

function praise({ stroke, missesPerStroke }: LessonState): string {
  if (stroke === missesPerStroke.length - 1) return 'one-more';
  return PRAISE[(stroke - 1) % PRAISE.length];
}

// Only letters turn into a picture. The state has no glyph kind, but digit IDs are numerals.
function endEffect({ glyph }: LessonState): Reaction['effect'] {
  return /^\d+$/.test(glyph) ? 'sparks' : 'comeAlive';
}
