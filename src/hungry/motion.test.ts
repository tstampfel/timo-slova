import { PICTURES } from '../engine/hungryRobot';
import { CARD, MOUTH, PLACES, TILE } from './layout';
import { CHEW_MS, EAT_MS, FLY_MS, hopAt, mouthAt } from './motion';

test('the mouth is open until the picture is in it, chews, and then he laughs', () => {
  expect(mouthAt(0)).toBe(1);
  expect(mouthAt(FLY_MS)).toBe(1);
  const chewing = Array.from({ length: 60 }, (_, i) => mouthAt(FLY_MS + (i * CHEW_MS) / 60));
  expect(Math.min(...chewing)).toBeLessThan(0.3);
  expect(Math.min(...chewing)).toBeGreaterThan(0);
  expect(mouthAt(FLY_MS + CHEW_MS)).toBe(0); // closed: the smile is seen
});

test('he hops only while he laughs, and ends on his feet', () => {
  expect(hopAt(FLY_MS + CHEW_MS)).toBeCloseTo(0);
  expect(hopAt(FLY_MS + CHEW_MS + 150)).toBeLessThan(-5);
  expect(hopAt(EAT_MS)).toBeCloseTo(0);
  expect(hopAt(EAT_MS + 1000)).toBe(0);
});

test('every picture has a place, clear of Timo, the robot, the edge and the navigation bar', () => {
  expect(PLACES).toHaveLength(PICTURES);
  for (const [i, { left, top }] of PLACES.entries()) {
    expect(left).toBeGreaterThan(48 + 240); // Timo
    expect(left + CARD.width).toBeLessThan(1280);
    expect(top).toBeGreaterThan(MOUTH.y + 200); // the feet of the robot
    expect(top).toBeGreaterThan(TILE.top + TILE.size);
    expect(top + CARD.height).toBeLessThan(732);
    if (i > 0) expect(left).toBeGreaterThan(PLACES[i - 1].left + CARD.width + 24); // two rings
  }
});
