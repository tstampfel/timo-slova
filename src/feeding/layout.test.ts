import { BOX as TIMO_BOX, OVERHANG } from '../timo/poses';
import {
  BORDER,
  BOX,
  BUBBLE,
  BUTTON,
  CIRCLE,
  circlePlaces,
  COG_SCALE,
  cogAt,
  cogPlaces,
  MOUTH,
  NUMBER,
  TIMO,
} from './layout';

const COG = 83.4 * COG_SCALE;
const counts = Array.from({ length: 10 }, (_, i) => i + 4); // 3 more than 1 to 10
const inBox = ({ x, y }: { x: number; y: number }) => ({
  x: x - BOX.left - BORDER,
  y: y - BOX.top - BORDER,
});

test.each(counts)('%i cogs lie in the box and do not touch', (count) => {
  const places = cogPlaces(count);
  expect(places).toHaveLength(count);
  for (const [i, { x, y }] of places.entries()) {
    expect(x - COG / 2).toBeGreaterThan(BOX.left + BORDER);
    expect(x + COG / 2).toBeLessThan(BOX.left + BOX.width - BORDER);
    expect(y - COG / 2).toBeGreaterThan(BOX.top + BORDER);
    expect(y + COG / 2).toBeLessThan(BOX.top + BOX.height - BORDER);
    for (const other of places.slice(0, i)) {
      expect(Math.hypot(x - other.x, y - other.y)).toBeGreaterThan(COG);
    }
  }
});

test.each(counts)('a touch on or beside one of %i cogs finds it', (count) => {
  for (const [i, { x, y }] of cogPlaces(count).entries()) {
    expect(cogAt(inBox({ x, y }), count)).toBe(i);
    expect(cogAt(inBox({ x: x + 45, y: y - 45 }), count)).toBe(i);
  }
});

test('a touch where no cog lies finds none', () => {
  const [first] = cogPlaces(4);
  expect(cogAt(inBox({ x: first.x - 80, y: first.y }), 4)).toBe(-1);
  expect(cogAt(inBox({ x: first.x, y: first.y + 80 }), 4)).toBe(-1);
});

test('nothing lies on something else, and all ends above 732', () => {
  const scale = TIMO.width / TIMO_BOX.width;
  const timoRight = TIMO.left + TIMO.width + OVERHANG * scale;
  expect(TIMO.top + TIMO_BOX.height * scale).toBeLessThan(732);
  expect(BOX.top + BOX.height).toBeLessThan(732);
  expect(BOX.left + BOX.width).toBeLessThan(1280);
  expect(timoRight).toBeLessThan(BOX.left);
  expect(BUBBLE.top + 32 + 3 * 40).toBeLessThan(TIMO.top); // three lines
  expect(BUBBLE.left + BUBBLE.width).toBeLessThan(NUMBER.left);
  expect(NUMBER.left + NUMBER.width).toBeLessThan(BUTTON.left);
  expect(MOUTH.x).toBeGreaterThan(TIMO.left);
  for (const { left, top } of circlePlaces(10)) {
    expect(left).toBeGreaterThan(timoRight);
    expect(left + CIRCLE).toBeLessThan(BUTTON.left);
    expect(top).toBeGreaterThan(NUMBER.top + NUMBER.height);
    expect(top + CIRCLE).toBeLessThan(BOX.top);
  }
});
