import type { Point } from '../types';

// Places on the 1280 x 800 screen, from docs/design/TkoImaVise.dc.html. The groups are a little
// higher and lower there; here the robots stand above the tablet's navigation bar, so everything
// ends above 732, and there is room for the button "Isto" in the middle.

export const GROUP = { top: 170, width: 400, height: 380 };
export const LEFTS = { left: 346, right: 826 };
export const BORDER = 10;

/** Below the groups: a robot on the outside, the number of its balls beside it. */
export const NUMBER = { size: 96, top: 600, lefts: { left: 492, right: 984 } };
export const ROBOTS = { y: 650, scale: 0.42, xs: { left: 420, right: 1152 } };
/** Between the numbers, in the middle of both groups. */
export const SAME = { left: 666, top: 600, width: 240, height: 96 };
export const AGAIN = { left: 738, top: 600 };
export const SPEAKER = { left: 1130, top: 40, size: 96 };

export const BALL = 74;
const PER_ROW = 3;
const STEP = 86; // from one ball to the next: the same for every amount

/**
 * The left top corner of each ball in a group, in reading order. The balls always have the same size
 * and lie equally close, in rows of three, so a group takes only as much room as it has balls.
 */
export function ballsAt(count: number): Point[] {
  const rows = Math.ceil(count / PER_ROW);
  const inside = { width: GROUP.width - 2 * BORDER, height: GROUP.height - 2 * BORDER };
  return Array.from({ length: count }, (_, ball) => {
    const row = Math.floor(ball / PER_ROW);
    const inRow = Math.min(PER_ROW, count - row * PER_ROW);
    const from = (size: number, balls: number) => (size - (balls - 1) * STEP - BALL) / 2;
    return {
      x: from(inside.width, inRow) + (ball % PER_ROW) * STEP,
      y: from(inside.height, rows) + row * STEP,
    };
  });
}
