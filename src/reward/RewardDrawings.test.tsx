import type { ReactElement } from 'react';
import { Group } from '@shopify/react-native-skia';
import type { SharedValue } from 'react-native-reanimated';

import { letters } from '../../content/letters';
import { pathToPoints, resample } from '../strokes/path';
import { checkStroke } from '../strokes/checkStroke';
import { TOLERANCE } from '../lesson/scene';
import type { Point } from '../types';
import type { Move } from './moves';
import { type Part, PICTURE, pictures } from './pictures';
import { inkPath, pictureFit, RewardPicture, Sparks, SPILL } from './RewardDrawings';

// Draws the real pictures with Skia's web build, as in src/timo/timo.test.tsx.
jest.mock('@shopify/react-native-skia', () =>
  jest.requireActual('@shopify/react-native-skia/lib/commonjs/headless'),
);
// Jest resolves files for native, where Skia would look for its native module.
jest.mock('@shopify/react-native-skia/lib/commonjs/sksg/Container', () =>
  jest.requireActual('@shopify/react-native-skia/lib/commonjs/sksg/Container.js'),
);
// Nothing moves in a still picture: a derived value is just its first value.
jest.mock('react-native-reanimated', () => ({
  useDerivedValue: (read: () => unknown) => {
    const value = read();
    return { value, get: () => value, _isReanimatedSharedValue: true };
  },
}));

type Headless = typeof import('@shopify/react-native-skia/lib/typescript/src/headless');

const INK = [31, 138, 109, 255];
const EMPTY = [0, 0, 0, 0];

// The letter of each picture as the owner approved it in issue #11, stroke by stroke in writing
// order, with the stroke of the writing box that has to land on it.
const APPROVED: Record<string, [stroke: string, inPicture: string][]> = {
  I: [['M50 0 V100', 'M180 34 V184']],
  T: [
    ['M50 0 V100', 'M180 196 V312'],
    ['M10 0 H90', 'M72 196 H288'],
  ],
  O: [
    [
      'M78.3 14.6 C62.7 -4.9 37.3 -4.9 21.7 14.6 C6.1 34.1 6.1 65.9 21.7 85.4 C37.3 104.9 62.7 104.9 78.3 85.4 C93.9 65.9 93.9 34.1 78.3 14.6',
      'M256.4 96.9 A108 126 0 1 0 256.4 275.1 A108 126 0 0 0 256.4 96.9',
    ],
  ],
  A: [
    ['M50 0 L13 100', 'M180 34 L64 312'],
    ['M50 0 L87 100', 'M180 34 L296 312'],
    ['M28 60 H72', 'M111 200 H249'],
  ],
  M: [
    ['M20 0 L4 100', 'M117 48 L83 250'],
    ['M20 0 L50 100', 'M117 48 L180 250'],
    ['M80 0 L50 100', 'M243 48 L180 250'],
    ['M80 0 L96 100', 'M243 48 L277 250'],
  ],
};
const ids = Object.keys(pictures);
const ink = (id: string) => APPROVED[id].map(([stroke]) => pathToPoints(stroke));

let headless: Headless;

const time = (ms: number) => ({ value: ms, get: () => ms }) as SharedValue<number>;

async function draw(drawing: ReactElement, { width, height } = PICTURE) {
  const image = await headless.drawOffscreen(headless.makeOffscreenSurface(width, height), drawing);
  const pixels = image.readPixels() as Uint8Array;
  const at = (x: number, y: number) => {
    const start = (Math.round(y) * width + Math.round(x)) * 4;
    return [...pixels.slice(start, start + 4)];
  };
  return { pixels, at };
}
const drawPicture = (id: string, ms: number, still = false) =>
  draw(<RewardPicture picture={pictures[id]} ink={ink(id)} ms={time(ms)} still={still} />);

const movesOf = (parts: Part[]): Move[] =>
  parts.flatMap((part) => ('move' in part ? [part.move, ...movesOf(part.parts)] : []));

beforeAll(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: false });
  const init = jest.requireActual('canvaskit-wasm/bin/full/canvaskit');
  Object.assign(globalThis, { CanvasKit: await init({}) });
  headless = jest.requireMock('@shopify/react-native-skia');
});

test('I, T, O, A and M have a picture', () => {
  expect(ids.sort()).toEqual(['A', 'I', 'M', 'O', 'T']);
});

// Only the shape counts: the order and the number of strokes may change.
test.each(letters.filter(({ id }) => id in pictures))(
  '$id has the shape that its picture is made for',
  ({ id, strokes }) => {
    const points = (paths: string[]) => paths.flatMap((path) => resample(pathToPoints(path)));
    const { letter } = pictures[id];
    const drawn = points(strokes.map(({ path }) => inkPath(pathToPoints(path), letter)));
    const approved = points(APPROVED[id].map(([, inPicture]) => inPicture));
    const gap = (point: Point, others: Point[]) =>
      Math.min(...others.map(({ x, y }) => Math.hypot(x - point.x, y - point.y)));
    // Half the distance between two points of the longest stroke, and a little more.
    expect(Math.max(...drawn.map((point) => gap(point, approved)))).toBeLessThan(14);
    expect(Math.max(...approved.map((point) => gap(point, drawn)))).toBeLessThan(14);
  },
);

test.each(ids)('%s: a well written letter lies on the approved one', (id) => {
  for (const [stroke, inPicture] of APPROVED[id]) {
    const drawn = resample(pathToPoints(inkPath(pathToPoints(stroke), pictures[id].letter)));
    const approved = resample(pathToPoints(inPicture));
    const gaps = drawn.map(({ x, y }, i) => Math.hypot(x - approved[i].x, y - approved[i].y));
    expect(Math.max(...gaps)).toBeLessThan(3);
  }
});

test('gentle turns of the ink are rounded and corners stay sharp', () => {
  const place = { x: 0, y: 0, width: 100, height: 100 };
  const path = (...points: [number, number][]) =>
    inkPath(
      points.map(([x, y]) => ({ x, y })),
      place,
    );
  expect(path([0, 0], [20, 0], [40, 10])).toBe(
    'M0.00 0.00 L10.00 0.00 Q20.00 0.00 30.00 5.00 L40.00 10.00',
  );
  expect(path([0, 0], [0, 80], [50, 80])).toBe('M0.00 0.00 L0.00 80.00 L50.00 80.00');
});

test.each(ids)('%s: the letter is alone at first, then the picture is around it', async (id) => {
  const { x, y } = pathToPoints(APPROVED[id][0][1])[0];
  const start = await drawPicture(id, 0);
  const end = await drawPicture(id, 2000);
  expect(start.at(x, y + 5)).toEqual(INK);
  expect(end.at(x, y + 5)).toEqual(INK);
  const painted = (pixels: Uint8Array) => pixels.filter((value, i) => i % 4 === 3 && value).length;
  expect(painted(end.pixels)).toBeGreaterThan(painted(start.pixels) * 1.3);
});

test('the nose of the cat is over the letter', async () => {
  expect((await drawPicture('M', 0, true)).at(180, 246)).toEqual([229, 83, 61, 255]);
});

test.each(ids)('%s moves, and starts as it is drawn', (id) => {
  const moves = movesOf(pictures[id].behind);
  expect(moves.length).toBeGreaterThan(0);
  for (const { at } of moves) {
    const rest = at(0);
    expect(rest.opacity ?? 1).toBe(1);
    for (const step of rest.transform) {
      const [[kind, amount]] = Object.entries(step);
      expect(amount).toBeCloseTo(kind.startsWith('scale') ? 1 : 0);
    }
    const seen = new Set(Array.from({ length: 60 }, (_, i) => JSON.stringify(at(i * 50))));
    expect(seen.size).toBeGreaterThan(3);
  }
});

test.each(ids)('%s stays inside its canvas while it moves', async (id) => {
  for (const ms of [1000, 1500, 2250, 2670, 3100]) {
    const { at } = await drawPicture(id, ms);
    for (let x = 0; x < PICTURE.width; x++) {
      expect(at(x, 0)).toEqual(EMPTY);
      expect(at(x, PICTURE.height - 1)).toEqual(EMPTY);
    }
    for (let y = 0; y < PICTURE.height; y++) {
      expect(at(0, y)).toEqual(EMPTY);
      expect(at(PICTURE.width - 1, y)).toEqual(EMPTY);
    }
  }
});

// The canvas on the tablet: the space for the picture at 1280 x 800, and what is around it.
const CANVAS = { width: 720 + 2 * SPILL, height: 528 + 2 * SPILL };

test.each(ids)('%s: ink that strays as far as the checker allows is not cut off', async (id) => {
  const far = TOLERANCE - 0.1; // exactly on the limit, rounding decides
  for (const [dx, dy] of [
    [0, far],
    [0, -far],
    [far, 0],
    [-far, 0],
  ]) {
    const strayed = ink(id).map((line) => line.map(({ x, y }) => ({ x: x + dx, y: y + dy })));
    strayed.forEach((line, i) => {
      expect(checkStroke(line, { path: APPROVED[id][i][0] }, TOLERANCE)).toEqual({ ok: true });
    });
    const { at } = await draw(
      <Group transform={pictureFit(CANVAS)}>
        <RewardPicture picture={pictures[id]} ink={strayed} ms={time(0)} still={false} />
      </Group>,
      CANVAS,
    );
    const edge: number[] = [];
    for (let x = 0; x < CANVAS.width; x++) edge.push(at(x, 0)[3], at(x, CANVAS.height - 1)[3]);
    for (let y = 0; y < CANVAS.height; y++) edge.push(at(0, y)[3], at(CANVAS.width - 1, y)[3]);
    expect(Math.max(...edge)).toBe(0);
  }
});

test('the picture itself fills the space without the spill', () => {
  expect(pictureFit(CANVAS)).toEqual([
    { translateX: SPILL + 72 },
    { translateY: SPILL },
    { scale: 1.6 },
  ]);
});

test('the sparks fly out and are gone after a moment, but stay without motion', async () => {
  const middle = { x: 400, y: 400 };
  const visible = async (ms: number, still = false) => {
    const sparks = <Sparks from={middle} ms={time(ms)} still={still} />;
    return (await draw(sparks, { width: 800, height: 800 })).pixels.some((value) => value > 0);
  };
  expect(await visible(300)).toBe(true);
  expect(await visible(2000)).toBe(false);
  expect(await visible(0, true)).toBe(true);
});
