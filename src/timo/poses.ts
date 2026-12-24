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

/** Only numbers, so that any pose can move smoothly into any other. */
export type Pose = {
  /** Start, bend and end of the hose: x and y of each. */
  leftArm: number[];
  rightArm: number[];
  /**
   * x, y and degrees: 0 points right, 90 down, 180 left. The left claw counts on past 180
   * when raised, so that it swings up past his side and not through his body.
   */
  leftClaw: number[];
  rightClaw: number[];
  /**
   * Left corner, bend of the lower lip, right corner, bend of the upper lip: x and y of each.
   * The mouth is closed when both lips bend the same way.
   */
  mouth: number[];
  /** 1 when the eyes stay closed for the whole mood, otherwise 0. */
  eyesShut: number[];
  /** Height of a closed eye's line at its ends and at its bend. */
  lid: number[];
  /** Red, green and blue. */
  lamp: number[];
  /** Turning speed of the chest cogs, in degrees per second. */
  cogSpeed: number[];
};

const RED = [229, 83, 61];
const YELLOW = [255, 210, 63];
const GREY = [143, 166, 181];

const LID_DOWN = [104, 113];
const LID_UP = [109, 95];

const resting: Pose = {
  leftArm: [66, 200, 32, 206, 28, 232],
  leftClaw: [27, 244, 95],
  rightArm: [174, 200, 208, 206, 212, 232],
  rightClaw: [213, 244, 85],
  mouth: [104, 143, 120, 153, 136, 143, 120, 153],
  eyesShut: [0],
  lid: LID_DOWN,
  lamp: RED,
  cogSpeed: [30],
};

export const POSES: Record<Mood, Pose> = {
  idle: resting,
  watch: {
    ...resting,
    mouth: [110, 146, 120, 146, 130, 146, 120, 146],
  },
  show: {
    ...resting,
    rightArm: [174, 204, 204, 208, 226, 188],
    rightClaw: [235, 180, -40],
    mouth: [104, 141, 120, 160, 136, 141, 120, 141],
  },
  cheer: {
    ...resting,
    leftArm: [66, 206, 24, 204, 14, 170],
    leftClaw: [11, 158, 255],
    rightArm: [174, 206, 216, 204, 226, 170],
    rightClaw: [229, 158, -75],
    mouth: [100, 140, 120, 163, 140, 140, 120, 140],
    eyesShut: [1],
    lid: LID_UP,
    lamp: YELLOW,
    cogSpeed: [106],
  },
  think: {
    ...resting,
    rightArm: [174, 206, 226, 214, 222, 182],
    rightClaw: [221, 170, -95],
    mouth: [110, 148, 120, 142, 131, 147, 120, 142],
    cogSpeed: [76],
  },
  encourage: {
    ...resting,
    leftArm: [66, 204, 34, 210, 14, 194],
    leftClaw: [5, 186, 220],
    rightArm: [174, 204, 206, 210, 226, 194],
    rightClaw: [235, 186, -40],
    mouth: [102, 142, 120, 156, 138, 142, 120, 156],
  },
  sleepy: {
    ...resting,
    mouth: [115, 147, 120, 147, 125, 147, 120, 147],
    eyesShut: [1],
    lamp: GREY,
    cogSpeed: [0],
  },
};

const AHEAD = [0, 0];

/** How far the pupils look away from the middle, x and y, while there is no point to follow. */
export const GAZES: Record<Mood, number[]> = {
  idle: AHEAD,
  watch: [5, 4],
  show: AHEAD,
  cheer: AHEAD,
  think: [5, -6],
  encourage: AHEAD,
  sleepy: AHEAD,
};
