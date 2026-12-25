import type { LessonState, Reaction, StrokeResult } from '../types';

export type Moment =
  | { type: 'demoDone' | 'replayDone' | 'strokeDone' | 'drawTogether' | 'ignored' }
  | { type: 'miss'; why: Extract<StrokeResult, { ok: false }>['why']; replay: boolean };

// Reserved ID: the lesson screen replaces it with the sound of the glyph.
const GLYPH_SOUND = 'glyph-sound';
const PRAISE = ['bravo', 'great', 'super'];

// Everything the child sees or hears in a lesson is chosen here.
// `state` is the state after the moment. Voice lines are in content/voice-lines.ts.
export function reactionFor(moment: Moment, state: LessonState): Reaction {
  switch (moment.type) {
    case 'demoDone':
      return { mood: 'show', say: [GLYPH_SOUND, 'step-trace'] };
    case 'replayDone':
      return { mood: 'encourage', say: ['your-turn'] };
    case 'strokeDone':
      if (state.done)
        return { mood: 'cheer', say: [GLYPH_SOUND, 'letter-done'], effect: 'comeAlive' };
      if (state.stroke === 0)
        return { mood: 'cheer', say: [GLYPH_SOUND, `step-${state.step}`], effect: 'sparks' };
      return { mood: 'show', say: [praise(state)], effect: 'sparks' };
    case 'miss': {
      const say = [state.step === 'alone' ? aloneHelp(state) : `help-${moment.why}`];
      return moment.replay ? { mood: 'show', say, replayStroke: true } : { mood: 'encourage', say };
    }
    case 'drawTogether': {
      const together = { say: ['help-together'], drawTogether: true };
      return state.done
        ? { mood: 'cheer', ...together, effect: 'comeAlive' }
        : { mood: 'encourage', ...together };
    }
    case 'ignored':
      return { mood: state.done ? 'cheer' : 'show' };
  }
}

/** Writing alone: "try again" after the first miss, then the dot is there to start from. */
function aloneHelp({ misses }: LessonState): string {
  return misses === 1 ? 'help-shape' : 'help-start';
}

function praise({ stroke, missesPerStroke }: LessonState): string {
  if (stroke === missesPerStroke.length - 1) return 'one-more';
  return PRAISE[(stroke - 1) % PRAISE.length];
}
