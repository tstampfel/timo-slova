import { MACHINE_COGS } from '../engine/machine';
import type { Point } from '../types';

// Places on the 1280 x 800 screen of the design, and the times of the flight.

export const MACHINE = { x: 470, y: 230 }; // where 0, 0 of ploca.svg is

/** The board that puts the ten pegs of pegCentres on the pegs of the drawing. */
export const PEGS = { x: MACHINE.x + 42.5, y: MACHINE.y + 55, width: 675, height: 260 };

// The loose cogs. The navigation bar covers what is below `bottom`.
const ROW = { left: 470, step: 76, top: 664, bottom: 740 };
export const LOOSE_SCALE = 0.85;

export const loosePlace = (place: number): Point => ({
  x: ROW.left + (place + 0.5) * ROW.step,
  y: (ROW.top + ROW.bottom) / 2,
});

export function isOnPegs({ x, y }: Point): boolean {
  return x >= 480 && x <= 1220 && y >= 262 && y <= 556;
}

/** The place in the row under a touch, with or without a cog. */
export function placeUnder({ x, y }: Point): number | undefined {
  const place = Math.floor((x - ROW.left) / ROW.step);
  const inRow = y >= ROW.top && y <= ROW.bottom && place >= 0 && place < MACHINE_COGS;
  return inRow ? place : undefined;
}

/** Puts the still stars of reduced motion where the sky is free, most of them left of the machine. */
export const STARS_AROUND: Point = { x: 740, y: 305 };

export const UP_MS = 1500;
export const AWAY_MS = 2000;
export const DOWN_MS = 3000;
