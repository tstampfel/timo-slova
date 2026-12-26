import { cardBox } from '../canvas/ink';
import { CHEESE, MINUS, MOUSE_SCALE, mouseWay, pieces, TABLE, WRITING } from './layout';
import { nextPlay, type Play, startPlay } from './play';

test.each(Array.from({ length: 20 }, (_, i) => i + 1))('%i pieces fit on the table', (count) => {
  const places = pieces(count);
  expect(places).toHaveLength(count);
  for (const [i, { x, y, scale }] of places.entries()) {
    const [width, height] = [CHEESE.width * scale, CHEESE.height * scale];
    expect(Math.min(x - width / 2, y - height / 2)).toBeGreaterThanOrEqual(0);
    expect(x + width / 2).toBeLessThanOrEqual(TABLE.width);
    expect(y + height / 2).toBeLessThanOrEqual(TABLE.height);
    expect(width).toBeGreaterThan(50);
    for (const other of places.slice(0, i)) {
      expect(Math.abs(x - other.x) > width || Math.abs(y - other.y) > height).toBe(true);
    }
  }
});

test('what the child needs ends above 732, and there is room to write', () => {
  expect(WRITING.top + WRITING.height).toBeLessThan(732);
  expect(WRITING.left + WRITING.width).toBeLessThan(1280);
  expect(WRITING.top).toBeGreaterThan(TABLE.top + TABLE.height);
  expect(MINUS.left + MINUS.width).toBeLessThan(WRITING.left);
  const { left, right } = cardBox(WRITING);
  expect(left).toBeLessThan(-70);
  expect(right).toBeGreaterThan(170);
});

test('the mouse comes to the last pieces one after the other, and then waits beside the table', () => {
  let now: Play = startPlay({ all: 5, eaten: 2 });
  expect(mouseWay(now).x).toBeGreaterThanOrEqual(1280);
  now = nextPlay(now, { type: 'tap' });
  while (now.round.phase === 'count') {
    expect(mouseWay(now).x).toBeGreaterThanOrEqual(1280);
    now = nextPlay(now, { type: 'counted' });
  }
  for (const piece of [4, 3]) {
    const { x, y } = pieces(5)[piece];
    const way = mouseWay(now);
    expect(way.x + 174 * MOUSE_SCALE).toBeCloseTo(TABLE.left + x);
    expect(way.y + 136 * MOUSE_SCALE).toBeCloseTo(TABLE.top + y);
    expect(way.ms).toBeGreaterThan(0);
    now = nextPlay(now, { type: 'arrived' });
  }
  const beside = mouseWay(now);
  // Its whiskers, the first thing on the left, are at 100.
  expect(beside.x + 100 * MOUSE_SCALE).toBeGreaterThan(TABLE.left + TABLE.width);
  expect(beside.y + 208 * MOUSE_SCALE).toBeLessThan(WRITING.top);
  now = nextPlay(now, { type: 'arrived' });
  expect(now.canWrite).toBe(true);
  expect(mouseWay(now)).toEqual(beside); // it stays there
});
