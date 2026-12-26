import { pathToPoints } from '../strokes/path';
import {
  POP_PEAK,
  PULSE_PEAK,
  ROAD,
  ROAD_PARTS,
  SPOTS,
  STARS,
  START,
  START_PEAK,
  starsOfNumber,
  TIMO_SPOTS,
  TIMO_WIDTH,
  YELLOW_SIZE,
} from './layout';

const WORLD_CARDS = 656;
const COUNT_BOTTOM = 134;
const ROBOT_CARD = 1040; // its left side; it is the small card of the robot, beside the path
const TIMO_HEIGHT = (TIMO_WIDTH * 300) / 240;
const BOB = 8;
const CLAWS = 12; // they reach past his box

const start = START.top + START.height / 2;
const startTop = start - (START.height / 2) * START_PEAK;
const startBottom = start + (START.height / 2) * START_PEAK;

test('"Kreni!" stays clear of the world cards, also at its biggest', () => {
  expect(START_PEAK).toBeGreaterThan(PULSE_PEAK);
  expect(startBottom).toBeLessThan(WORLD_CARDS);
});

test.each(SPOTS)('the letter at $x, $y touches nothing at the top of its pop', ({ x, y }) => {
  expect(POP_PEAK).toBeGreaterThan(PULSE_PEAK);
  const radius = (YELLOW_SIZE / 2) * POP_PEAK;
  expect(y + radius).toBeLessThan(startTop);
  const right = Math.max(radius, ...STARS.map((star) => (star.x + star.reach) * POP_PEAK));
  expect(x + right).toBeLessThan(ROBOT_CARD);
});

test.each([0, 1, 2, 3, 4])('Timo at letter %i is between the count and the pulsing letter', (i) => {
  const { x, y } = TIMO_SPOTS[i];
  expect(y - BOB).toBeGreaterThanOrEqual(COUNT_BOTTOM);
  expect(y + TIMO_HEIGHT).toBeLessThan(SPOTS[i].y - (YELLOW_SIZE / 2) * PULSE_PEAK);
  expect(x + TIMO_WIDTH + CLAWS).toBeLessThan(ROBOT_CARD);
});

test('the road goes through every letter, in order', () => {
  const points = pathToPoints(ROAD);
  for (const spot of SPOTS) expect(points).toContainEqual(spot);
  expect(ROAD_PARTS).toEqual([...ROAD_PARTS].sort((a, b) => a - b));
  expect(ROAD_PARTS[0]).toBeGreaterThan(0);
  expect(ROAD_PARTS[4]).toBeLessThan(1);
});

test('the stars of a number stay clear of Timo and inside the screen', () => {
  // The middle of the wheels: five of 160 with gaps of 35, in the space from 286 to 1280.
  const middle = (column: number) => 286 + (994 - 940) / 2 + 80 + column * 195;
  const biggest = 1.15 * PULSE_PEAK;
  for (let value = 1; value <= 10; value++) {
    for (const { x, reach } of starsOfNumber(value)) {
      expect(middle((value - 1) % 5) + (x - reach) * biggest).toBeGreaterThan(300);
      expect(middle((value - 1) % 5) + (x + reach) * biggest).toBeLessThan(1280);
    }
  }
});
