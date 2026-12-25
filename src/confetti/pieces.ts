import type { ConfettiSize } from '../engine/confetti';
import type { Point } from '../types';

// Where every piece of confetti is at a time, on the 1280 x 800 screen of the designs.

export const CONFETTI_MS = { small: 2000, big: 4000, still: 2000 };
export const COLORS = ['#FFC533', '#E5533D', '#2E8FC0', '#1F8A6D', '#F7A8B8', '#7FE3D0'];
export const SHAPES = ['cog', 'nut', 'star', 'strip'] as const;

const SMALL = 40;
const BIG = 120;
export const STILL_STARS = 8;

export type Piece = {
  shape: (typeof SHAPES)[number];
  color: number; // index in COLORS
  scale: number;
  from: Point;
  burst: Point; // how far it flies out, fast at first
  fall: number; // how far it falls, evenly
  sway: number;
  spin: number; // radians
  delay: number;
  time: number; // ms from its start to its end
};

/** How far the still stars are left and right of the middle, in turns. */
const STARS_AT: [number, number] = [300, 350];

/** 'still' is for reduced motion: stars that stay where they are, `starsAt` from the middle. */
export function pieces(size: ConfettiSize | 'still', around: Point, starsAt = STARS_AT): Piece[] {
  if (size === 'still')
    return Array.from({ length: STILL_STARS }, (_, i) => still(i, around, starsAt));
  if (size === 'big') return Array.from({ length: BIG }, (_, i) => big(i));
  return Array.from({ length: SMALL }, (_, i) => small(i, around));
}

function small(i: number, from: Point): Piece {
  const angle = ((i + random(i, 1)) / SMALL) * 2 * Math.PI;
  const reach = between(300, 540, random(i, 2));
  return {
    ...look(i),
    from,
    burst: { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach * 0.7 },
    fall: between(260, 420, random(i, 3)),
    delay: 0,
    time: CONFETTI_MS.small,
  };
}

function big(i: number): Piece {
  const time = between(2200, 2800, random(i, 1));
  return {
    ...look(i),
    from: { x: ((i + random(i, 2)) / BIG) * 1280, y: -40 },
    burst: { x: 0, y: 0 },
    fall: 880,
    delay: random(i, 3) * (CONFETTI_MS.big - time),
    time,
  };
}

/** Half of them left of the picture and half right of it. */
function still(i: number, around: Point, starsAt: [number, number]): Piece {
  const row = Math.floor(i / 2);
  const side = i % 2 ? 1 : -1;
  return {
    ...look(i),
    shape: 'star',
    from: {
      x: around.x + side * starsAt[row % 2],
      y: around.y - 185 + row * 130,
    },
    burst: { x: 0, y: 0 },
    fall: 0,
    delay: 0,
    time: CONFETTI_MS.still,
  };
}

function look(i: number) {
  return {
    shape: SHAPES[i % SHAPES.length],
    color: Math.floor(random(i, 4) * COLORS.length),
    scale: between(0.6, 1, random(i, 5)),
    sway: between(-30, 30, random(i, 6)),
    spin: between(-9, 9, random(i, 7)),
  };
}

const between = (low: number, high: number, t: number) => low + (high - low) * t;

/** From 0 up to 1, and always the same for the same numbers. */
function random(i: number, use: number): number {
  const n = Math.sin((i + 1) * 12.9898 + use * 78.233) * 43758.5453;
  return n - Math.floor(n);
}

/** Runs for every piece in every frame, on the UI thread. */
export function placeAt({ from, burst, fall, sway, spin, delay, time }: Piece, ms: number) {
  'worklet';
  const t = Math.min(Math.max((ms - delay) / time, 0), 1);
  const out = 1 - (1 - t) ** 5;
  return {
    x: from.x + burst.x * out + sway * Math.sin(t * 9),
    y: from.y + burst.y * out + fall * t,
    angle: spin * t,
  };
}
