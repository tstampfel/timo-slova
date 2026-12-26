// How the robot eats. Runs once per frame on the UI thread; `ms` is the time since the picture
// began to fly.

export const FLY_MS = 700;
export const CHEW_MS = 1200;
const LAUGH_MS = 900;
export const EAT_MS = FLY_MS + CHEW_MS + LAUGH_MS;

const CHEWS = 3;
const HOPS = 3;

/** How far the mouth is open, up to 1. At 0 it is closed and the robot smiles. */
export function mouthAt(ms: number): number {
  'worklet';
  if (ms <= FLY_MS) return 1;
  const t = (ms - FLY_MS) / CHEW_MS;
  return t < 1 ? 0.2 + 0.8 * Math.abs(Math.cos(t * CHEWS * Math.PI)) : 0;
}

/** The small hops while he laughs. */
export function hopAt(ms: number): number {
  'worklet';
  const t = (ms - FLY_MS - CHEW_MS) / LAUGH_MS;
  return t > 0 && t < 1 ? -16 * Math.abs(Math.sin(t * HOPS * Math.PI)) : 0;
}
