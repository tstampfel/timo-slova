import { BALLOONS } from '../engine/catchLetter';
import { FLOAT, PLACES, SIZE } from './layout';

const GLOW = 12; // the ring around a balloon that glows
const TIMO_AND_SPEAKER = 426; // their right edge
const DOTS = 92; // the bottom of the title and the dots

test('every balloon has a place', () => expect(PLACES).toHaveLength(BALLOONS));

test('balloons never overlap, wherever each one is on its way up', () => {
  for (const [i, a] of PLACES.entries()) {
    for (const b of PLACES.slice(i + 1)) {
      const apartX = Math.abs(a.x - b.x) - SIZE;
      const apartY = Math.abs(a.y - b.y) - SIZE - FLOAT;
      expect(Math.max(apartX, apartY)).toBeGreaterThan(2 * GLOW);
    }
  }
});

test('they stay clear of Timo, the title, the edge and the navigation bar', () => {
  for (const { x, y } of PLACES) {
    expect(x).toBeGreaterThan(TIMO_AND_SPEAKER);
    expect(x + SIZE).toBeLessThan(1280);
    expect(y - FLOAT).toBeGreaterThan(DOTS);
    expect(y + SIZE).toBeLessThan(732);
  }
});
