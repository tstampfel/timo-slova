import type { Point } from '../types';

// Sizes and colours from docs/design/UloviSlovo.dc.html, on its 1280 x 800 screen.

export const SIZE = 152; // of a balloon, with its line
export const FLOAT = 14; // how far it goes up, and back down

const STARS = 8;
const STARS_AWAY = 118; // from the middle of the balloon

type Place = { x: number; y: number; color: string; ms: number }; // ms: up and down once

export const PLACES: Place[] = [
  { x: 444, y: 204, color: '#F7A8B8', ms: 3200 },
  { x: 654, y: 124, color: '#FFC533', ms: 3800 },
  { x: 864, y: 224, color: '#B7DF8C', ms: 3000 },
  { x: 1054, y: 134, color: '#7FB9DC', ms: 3600 },
  { x: 554, y: 454, color: '#C9B3E3', ms: 3400 },
  { x: 964, y: 464, color: '#F4A259', ms: 3100 },
];

/** Where the confetti of each balloon starts, and its still stars with reduced motion. */
export const BURSTS = PLACES.map(({ x, y }) => {
  const around: Point = { x: x + SIZE / 2, y: y + SIZE / 2 };
  const stars = Array.from({ length: STARS }, (_, i): Point => {
    const angle = (i * 2 * Math.PI) / STARS;
    return {
      x: around.x + Math.cos(angle) * STARS_AWAY,
      y: around.y + Math.sin(angle) * STARS_AWAY,
    };
  });
  return { around, stars };
});
