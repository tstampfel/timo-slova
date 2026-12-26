import { pathToPoints } from '../strokes/path';
import {
  GAMES_BUTTON,
  GAMES_PEAK,
  NEXT_WHEEL,
  ARROW_SIZE,
  NUMBERS,
  NUMBERS_ARROWS,
  NUMBERS_START_LEFT,
  NUMBERS_TIMO,
  OFFER,
  OFFER_PEAK,
  OFFER_PLACES,
  POP_PEAK,
  PULSE_PEAK,
  ROAD,
  ROAD_PARTS,
  ROAD_WIDTH,
  ROBOT_CARD,
  ROBOT_COUNT,
  ROBOT_PEAK,
  SPOTS,
  STARS,
  START,
  START_PEAK,
  starsOfNumber,
  SUN,
  TIMO_SPOTS,
  TIMO_WIDTH,
  WHEEL_SIZE,
  WORD_STAR,
  YELLOW_SIZE,
} from './layout';

const WORLD_CARDS = 656;
const COUNT_BOTTOM = 134;
const TIMO_HEIGHT = (TIMO_WIDTH * 300) / 240;
const BOB = 8;
const CLAWS = 12; // they reach past his box

/** The robot card and its count in their pulse. Both grow together. */
const ROBOT = boxOf(
  { ...ROBOT_CARD, height: ROBOT_CARD.height + ROBOT_COUNT.gap + ROBOT_COUNT.height },
  ROBOT_PEAK,
);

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
  expect(x + right).toBeLessThan(ROBOT.left);
});

test.each([0, 1, 2, 3, 4])('Timo at letter %i is between the count and the pulsing letter', (i) => {
  const { x, y } = TIMO_SPOTS[i];
  expect(y - BOB).toBeGreaterThanOrEqual(COUNT_BOTTOM);
  expect(y + TIMO_HEIGHT).toBeLessThan(SPOTS[i].y - (YELLOW_SIZE / 2) * PULSE_PEAK);
  expect(x + TIMO_WIDTH + CLAWS).toBeLessThan(ROBOT.left);
});

test('the road goes through every letter, in order', () => {
  const points = pathToPoints(ROAD);
  for (const spot of SPOTS) expect(points).toContainEqual(spot);
  expect(ROAD_PARTS).toEqual([...ROAD_PARTS].sort((a, b) => a - b));
  expect(ROAD_PARTS[0]).toBeGreaterThan(0);
  expect(ROAD_PARTS[4]).toBeLessThan(1);
});

test('the yellow filling ends right at each letter, as Skia measures the road', async () => {
  const init = jest.requireActual('canvaskit-wasm/bin/full/canvaskit');
  const canvasKit = await init({});
  const path = canvasKit.Path.MakeFromSVGString(ROAD);
  const measure = new canvasKit.ContourMeasureIter(path, false, 1).next();
  SPOTS.forEach((spot, i) => {
    const [x, y] = measure.getPosTan(ROAD_PARTS[i] * measure.length());
    expect(Math.hypot(x - spot.x, y - spot.y)).toBeLessThan(1);
  });
});

test('the road ends under the star, and stays clear of the robot card and its count', () => {
  const points = pathToPoints(ROAD);
  const end = points[points.length - 1];
  expect(end).toEqual({
    x: WORD_STAR.left + WORD_STAR.width / 2,
    y: WORD_STAR.top + WORD_STAR.height / 2,
  });
  for (const { x, y } of points) {
    const beside = Math.max(ROBOT.left - x, 0);
    const below = Math.max(y - ROBOT.bottom, 0);
    expect(Math.hypot(beside, below)).toBeGreaterThan(ROAD_WIDTH / 2);
  }
});

/** The middle of a wheel: rows of five, in the middle of the space right of Timo. */
function wheelAt(value: number) {
  const step = WHEEL_SIZE + NUMBERS.gap;
  const middle = (NUMBERS.left + 1280) / 2;
  const x = value === 0 ? middle : middle + (((value - 1) % 5) - 2) * step;
  const row = value === 0 ? 2 : Math.floor((value - 1) / 5);
  return { x, y: NUMBERS.top + WHEEL_SIZE / 2 + row * (WHEEL_SIZE + NUMBERS.rowGap) };
}

test('the stars of a number stay clear of Timo and inside the screen', () => {
  const biggest = NEXT_WHEEL * PULSE_PEAK;
  for (let value = 1; value <= 10; value++) {
    for (const { x, reach } of starsOfNumber(value)) {
      expect(wheelAt(value).x + (x - reach) * biggest).toBeGreaterThan(300);
      expect(wheelAt(value).x + (x + reach) * biggest).toBeLessThan(1280);
    }
  }
});

type Box = { left: number; top: number; right: number; bottom: number };
/** The space something needs at its biggest: it grows from its middle. */
function boxOf(at: { left: number; top: number; width: number; height: number }, peak = 1): Box {
  const [moreX, moreY] = [(at.width * (peak - 1)) / 2, (at.height * (peak - 1)) / 2];
  return {
    left: at.left - moreX,
    top: at.top - moreY,
    right: at.left + at.width + moreX,
    bottom: at.top + at.height + moreY,
  };
}
const timoBox = ({ x, y }: { x: number; y: number }, width: number): Box => ({
  left: x - CLAWS,
  top: y - BOB,
  right: x + width + CLAWS,
  bottom: y + (width * 300) / 240,
});
/** The yellow letter or number in its pulse, and its stars. */
const yellowBoxes = (x: number, y: number, radius: number, size: number, stars = STARS): Box[] =>
  [{ x: 0, y: 0, reach: radius }, ...stars].map((part) => ({
    left: x + (part.x - part.reach) * size,
    top: y + (part.y - part.reach) * size,
    right: x + (part.x + part.reach) * size,
    bottom: y + (part.y + part.reach) * size,
  }));
const touch = (a: Box, b: Box) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
const HOUSE = boxOf({ left: 32, top: 24, width: 72, height: 72 });

function expectApart(
  section: 'letters' | 'numbers',
  startLeft: number,
  timo: Box,
  yellow: Box[],
  others: Record<string, Box> = {},
) {
  const offer = boxOf({ ...OFFER_PLACES[section], ...OFFER }, OFFER_PEAK);
  const games = boxOf(GAMES_BUTTON, GAMES_PEAK);
  const kreni = boxOf({ ...START, left: startLeft }, PULSE_PEAK);
  const parts = { offer, games, kreni, timo, house: HOUSE, ...others };
  for (const [name, part] of Object.entries(parts)) {
    for (const [otherName, other] of Object.entries(parts)) {
      if (name < otherName) expect([name, otherName, touch(part, other)]).toContain(false);
    }
    // The stars of a letter are behind Timo's feet, so for him only the circle counts.
    const [circle] = yellow;
    const near = name === 'timo' ? [circle] : yellow;
    expect([name, 'yellow', near.some((box) => touch(part, box))]).toContain(false);
  }
}

test.each([0, 1, 2, 3, 4])('with an offer nothing touches at letter %i', (i) => {
  const { x, y } = SPOTS[i];
  const yellow = yellowBoxes(x, y, YELLOW_SIZE / 2, PULSE_PEAK);
  expectApart('letters', x - START.width / 2, timoBox(TIMO_SPOTS[i], TIMO_WIDTH), yellow, {
    robot: ROBOT,
    star: boxOf(WORD_STAR),
    worlds: { left: 32, top: WORLD_CARDS, right: 1248, bottom: 732 },
  });
});

test.each([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10])('with an offer nothing touches at number %i', (n) => {
  const { x, y } = wheelAt(n);
  const yellow = yellowBoxes(x, y, 74, NEXT_WHEEL * PULSE_PEAK, starsOfNumber(n));
  expectApart('numbers', NUMBERS_START_LEFT, timoBox(NUMBERS_TIMO, NUMBERS_TIMO.width), yellow);
});

// The second page has the places of 1 to 10.
describe('the arrows between the pages', () => {
  const size = { width: ARROW_SIZE, height: ARROW_SIZE };
  const next = boxOf({ ...NUMBERS_ARROWS.next, ...size });
  const back = boxOf({ ...NUMBERS_ARROWS.back, ...size });
  const timo = timoBox(NUMBERS_TIMO, NUMBERS_TIMO.width);
  const yellowAt = (n: number) => {
    const { x, y } = wheelAt(n);
    return yellowBoxes(x, y, 74, NEXT_WHEEL * PULSE_PEAK, starsOfNumber(n));
  };

  test.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])('with place %i as the next number', (n) => {
    expectApart('numbers', NUMBERS_START_LEFT, timo, yellowAt(n), { next });
    expectApart('numbers', NUMBERS_START_LEFT, timo, yellowAt(n), { back });
  });

  test("the first page's arrow is right of 0 and the machine, wherever 0 stands beside it", () => {
    const row = (NUMBERS.left + 1280) / 2;
    const zeroAndMachine = {
      left: row - (2 * WHEEL_SIZE + NUMBERS.gap) / 2,
      right: row + (2 * WHEEL_SIZE + NUMBERS.gap) / 2,
      ...{ top: wheelAt(0).y - WHEEL_SIZE / 2, bottom: wheelAt(0).y + WHEEL_SIZE / 2 },
    };
    expect(touch(next, zeroAndMachine)).toBe(false);
    expect(Math.max(next.bottom, back.bottom)).toBeLessThan(680); // the floor
  });
});

test('the sun stands free, beside the title, the button "Igre" and the robot card', () => {
  const TITLE_RIGHT = 765;
  const sun = boxOf({
    left: SUN.x - SUN.radius,
    top: SUN.y - SUN.radius,
    width: 2 * SUN.radius,
    height: 2 * SUN.radius,
  });
  expect(sun.left).toBeGreaterThan(TITLE_RIGHT);
  expect(sun.top).toBeGreaterThan(0);
  expect(touch(sun, boxOf(GAMES_BUTTON, GAMES_PEAK))).toBe(false);
  expect(touch(sun, ROBOT)).toBe(false);
});

test('the last row of numbers ends above the floor', () => {
  expect(wheelAt(0).y + WHEEL_SIZE / 2).toBeLessThan(680);
});
