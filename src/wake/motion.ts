// How a robot moves when it wakes up. Runs once per frame on the UI thread.

export type Stage = 'asleep' | 'waving' | 'dancing' | 'greeting';

export const WAVE_MS = 1500;
export const DANCE_MS = 3000;
/** The angle of the right arm in radians: 0 hangs, and this is the raised arm of the design. */
export const ARM_UP = -1.6;

const LIFT_MS = 300;
const BEAT_MS = 500; // one hop. WAVE_MS and DANCE_MS are whole beats, so no stage starts in the air.
const REST_MS = 2000; // after a dance, before the next one in the scene of the name

/** `ms` is the time since the stage began. */
export function poseAt(stage: Stage, ms: number): { arm: number; y: number; lean: number } {
  'worklet';
  if (stage === 'asleep') return { arm: 0, y: 0, lean: 0 };
  if (stage === 'waving') {
    const lift = Math.min(ms / LIFT_MS, 1);
    const t = Math.min(Math.max((ms - LIFT_MS) / (WAVE_MS - LIFT_MS), 0), 1);
    return { arm: ARM_UP * lift + 0.35 * Math.sin(t * 6 * Math.PI), y: 0, lean: 0 };
  }
  const t = ms % (DANCE_MS + REST_MS);
  if (stage === 'greeting' || t >= DANCE_MS) return { arm: ARM_UP, y: 0, lean: 0 };
  const beat = (t / BEAT_MS) * Math.PI;
  return {
    arm: ARM_UP + 0.3 * Math.sin(2 * beat),
    y: -26 * Math.abs(Math.sin(beat)),
    lean: 0.14 * Math.sin(beat),
  };
}
