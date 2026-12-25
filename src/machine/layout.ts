import { MACHINE_COGS } from '../engine/machine';
import type { Point } from '../types';

// Places on the 1280 x 800 screen of the design, and the times of the flight.

export const MACHINE = { x: 470, y: 230 }; // where 0, 0 of ploca.svg is

/** The board that puts the ten pegs of pegCentres on the pegs of the drawing. */
export const PEGS = { x: MACHINE.x + 42.5, y: MACHINE.y + 55, width: 675, height: 260 };

const ROW = { left: 508, step: 76, y: 702 }; // of the loose cogs, above the navigation bar
export const LOOSE_SCALE = 0.85;

export const loosePlace = (place: number): Point => ({ x: ROW.left + place * ROW.step, y: ROW.y });

export function isOnPegs({ x, y }: Point): boolean {
  return x >= 480 && x <= 1220 && y >= 262 && y <= 556;
}

export function isInRow({ x, y }: Point): boolean {
  const reach = ROW.step / 2;
  const right = ROW.left + (MACHINE_COGS - 1) * ROW.step;
  return y >= 662 && x >= ROW.left - reach && x <= right + reach;
}

/** The loose cog next to a touch in the row. */
export function nearestPlace({ x }: Point, loose: number[]): number | undefined {
  const far = (place: number) => Math.abs(loosePlace(place).x - x);
  return [...loose].sort((a, b) => far(a) - far(b))[0];
}

export const UP_MS = 1500;
export const AWAY_MS = 2000;
export const DOWN_MS = 3000;
