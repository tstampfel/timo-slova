import type { Mood } from '../types';

// Shapes and poses from docs/design/Timo.dc.html, in the design's 240 x 300 box.

export const BOX = { width: 240, height: 300 };
/** Raised claws reach past the sides of the box, so the canvas is this much wider on each side. */
export const OVERHANG = 18;

function cog(teeth: number, outer: number, inner: number): string {
  const points: string[] = [];
  for (let tooth = 0; tooth < teeth; tooth++) {
    for (const [offset, radius] of [
      [-0.32, inner],
      [-0.18, outer],
      [0.18, outer],
      [0.32, inner],
    ]) {
      const angle = ((tooth + offset) * 2 * Math.PI) / teeth;
      points.push(
        `${(Math.cos(angle) * radius).toFixed(2)} ${(Math.sin(angle) * radius).toFixed(2)}`,
      );
    }
  }
  return `M${points.join(' L')} Z`;
}

export const EAR_COG = cog(10, 27, 20);
export const CHEST_COG_TOP = cog(10, 16, 11.5);
export const CHEST_COG_BOTTOM = cog(8, 13, 9);

export type Claw = { x: number; y: number; degrees: number };
export type Pose = {
  leftArm: string;
  leftClaw: Claw;
  rightArm: string;
  rightClaw: Claw;
  mouth: string;
  /** An open mouth is filled, a closed one is only a line. */
  mouthOpen?: boolean;
  /** Eyes closed for the whole mood: curved up when happy, down when asleep. */
  eyesShut?: 'up' | 'down';
  /** How far the pupils look away from the middle. */
  gaze?: { x: number; y: number };
  lamp: string;
  /** Turning speed of the chest cogs, in degrees per second. */
  cogSpeed: number;
};

const RED = '#E5533D';
const restingLeft = {
  leftArm: 'M66 200 Q32 206 28 232',
  leftClaw: { x: 27, y: 244, degrees: 95 },
};
const restingRight = {
  rightArm: 'M174 200 Q208 206 212 232',
  rightClaw: { x: 213, y: 244, degrees: 85 },
};

export const POSES: Record<Mood, Pose> = {
  idle: {
    ...restingLeft,
    ...restingRight,
    mouth: 'M104 143 Q120 153 136 143',
    lamp: RED,
    cogSpeed: 30,
  },
  watch: {
    ...restingLeft,
    ...restingRight,
    mouth: 'M110 146 H130',
    gaze: { x: 5, y: 4 },
    lamp: RED,
    cogSpeed: 30,
  },
  show: {
    ...restingLeft,
    rightArm: 'M174 204 Q204 208 226 188',
    rightClaw: { x: 235, y: 180, degrees: -40 },
    mouth: 'M104 141 Q120 160 136 141 Z',
    mouthOpen: true,
    lamp: RED,
    cogSpeed: 30,
  },
  cheer: {
    leftArm: 'M66 206 Q24 204 14 170',
    leftClaw: { x: 11, y: 158, degrees: -105 },
    rightArm: 'M174 206 Q216 204 226 170',
    rightClaw: { x: 229, y: 158, degrees: -75 },
    mouth: 'M100 140 Q120 163 140 140 Z',
    mouthOpen: true,
    eyesShut: 'up',
    lamp: '#FFD23F',
    cogSpeed: 106,
  },
  think: {
    ...restingLeft,
    rightArm: 'M174 206 Q226 214 222 182',
    rightClaw: { x: 221, y: 170, degrees: -95 },
    mouth: 'M110 148 Q120 142 131 147',
    gaze: { x: 5, y: -6 },
    lamp: RED,
    cogSpeed: 76,
  },
  encourage: {
    leftArm: 'M66 204 Q34 210 14 194',
    leftClaw: { x: 5, y: 186, degrees: -140 },
    rightArm: 'M174 204 Q206 210 226 194',
    rightClaw: { x: 235, y: 186, degrees: -40 },
    mouth: 'M102 142 Q120 156 138 142',
    lamp: RED,
    cogSpeed: 30,
  },
  sleepy: {
    ...restingLeft,
    ...restingRight,
    mouth: 'M115 147 H125',
    eyesShut: 'down',
    lamp: '#8FA6B5',
    cogSpeed: 0,
  },
};
