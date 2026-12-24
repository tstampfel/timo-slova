import { BOX, type Pose } from './poses';

// How Timo moves from one pose to the next. Everything here runs once per frame on the UI thread.

/** After this long about two thirds of the way is done, after three times as long nearly all. */
const EASE_MS = 90;
/** Closer than this cannot be seen, so the movement is over. */
const ARRIVED = 0.01;

/** How far a pupil can move from the middle and stay on the white of the eye. */
export const GAZE_REACH = 7;
/** Points closer than this, in the design's units, move the pupils less than all the way. */
const GAZE_NEAR = 80;
const BETWEEN_EYES = { x: 120, y: 104 };

/** One step from what is shown towards the target. Returns the target itself on arrival. */
export function approach(shown: number[], target: number[], ms: number): number[] {
  'worklet';
  if (shown === target) return target;
  const share = 1 - Math.exp(-ms / EASE_MS);
  let arrived = true;
  const next = shown.map((value, i) => {
    const left = target[i] - value;
    if (Math.abs(left) > ARRIVED) arrived = false;
    return value + left * share;
  });
  return arrived ? target : next;
}

/** The same for a whole pose. Starts from whatever is shown, also halfway through a change. */
export function approachPose(shown: Pose, target: Pose, ms: number): Pose {
  'worklet';
  if (shown === target) return target;
  const next = { ...target };
  let arrived = true;
  for (const part of Object.keys(target) as (keyof Pose)[]) {
    next[part] = approach(shown[part], target[part], ms);
    if (next[part] !== target[part]) arrived = false;
  }
  return arrived ? target : next;
}

/** Nothing is left to move: the change is over, the cogs stand still and closed eyes hide the rest. */
export function atRest(shown: Pose, target: Pose): boolean {
  'worklet';
  return shown === target && target.cogSpeed[0] === 0 && target.eyesShut[0] === 1;
}

type Position = { x: number; y: number };
/** Where Timo is in the window, as Reanimated's `measure` returns it. */
type Box = { pageX: number; pageY: number; width: number };

/** Where the pupils go to look at a point in the window. */
export function gazeAt(point: Position, box: Box): number[] {
  'worklet';
  const scale = box.width / BOX.width;
  const x = (point.x - box.pageX) / scale - BETWEEN_EYES.x;
  const y = (point.y - box.pageY) / scale - BETWEEN_EYES.y;
  const reach = GAZE_REACH / Math.max(Math.hypot(x, y), GAZE_NEAR);
  return [x * reach, y * reach];
}
