import type { Point } from '../types';

// Sizes from docs/design/Most.dc.html, on its 1280 x 800 screen.

/** A little larger than in the design, so that a letter written to the side still fits. */
export const CARD = { left: 460, top: 104, width: 380, height: 340 };

export const PLANK = { width: 106, height: 46, top: 470 };
export const plankLeft = (plank: number) => 338 + 120 * plank; // counted from 0

export const TIMO = { width: 200, top: 232 };

/** The left side of Timo: 0 is in front of the bridge, then the planks from 1, then the other side. */
export function timoLeft(step: number, planks: number): number {
  if (step === 0) return 150;
  if (step > planks) return 866;
  return plankLeft(step - 1) + (PLANK.width - TIMO.width) / 2;
}

/** The middle of the robot friend and its size. */
export const FRIEND = { x: 1170, y: 360, scale: 0.72 };
/** How far its arm turns up, in radians, to meet the claw of a cheering Timo. */
export const HIGH_FIVE = -1.16;
/** Where the two hands meet. */
export const HANDS: Point = { x: 1066, y: 350 };
