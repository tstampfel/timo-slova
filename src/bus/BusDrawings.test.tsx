import type { ReactElement } from 'react';
import type { SharedValue } from 'react-native-reanimated';

import { AROUND_BUS, BusDrawing, Figure, SeaDrawing } from './BusDrawings';
import { FIGURE, FIGURE_SCALE, seatAt } from './layout';

// Draws with Skia's web build, as in src/word/SceneDrawing.test.tsx.
jest.mock('@shopify/react-native-skia', () =>
  jest.requireActual('@shopify/react-native-skia/lib/commonjs/headless'),
);
jest.mock('@shopify/react-native-skia/lib/commonjs/sksg/Container', () =>
  jest.requireActual('@shopify/react-native-skia/lib/commonjs/sksg/Container.js'),
);
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: {},
  useDerivedValue: (read: () => unknown) => {
    const value = read();
    return { value, get: () => value, _isReanimatedSharedValue: true };
  },
}));

type Headless = typeof import('@shopify/react-native-skia/lib/typescript/src/headless');
let headless: Headless;

async function draw(drawing: ReactElement, { width, height } = { width: 1280, height: 800 }) {
  const image = await headless.drawOffscreen(headless.makeOffscreenSurface(width, height), drawing);
  const pixels = image.readPixels() as Uint8Array;
  const at = (x: number, y: number) => {
    const start = (Math.round(y) * width + Math.round(x)) * 4;
    return [...pixels.slice(start, start + 4)];
  };
  return { image, at };
}

beforeAll(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: false });
  const init = jest.requireActual('canvaskit-wasm/bin/full/canvaskit');
  Object.assign(globalThis, { CanvasKit: await init({}) });
  headless = jest.requireMock('@shopify/react-native-skia');
});

const GLOW = [244, 129, 61, 255];
const FACE = [255, 255, 255, 255];
const seats = Array.from({ length: 10 }, (_, seat) => seatAt(seat));

test.each([1, 4, 10])('%i sit in the bus, and the counted ones glow', async (passengers) => {
  const { at } = await draw(<BusDrawing passengers={passengers} glowing={passengers - 1} />);
  // Between the eyes, and just outside the head on the left, above the arm.
  const faces = seats.map(({ x, y }) => at(x, y - 10).join() === FACE.join());
  expect(faces).toEqual(seats.map((_, seat) => seat < passengers));
  const glow = seats.map(({ x, y }) => at(x - 35 * FIGURE_SCALE, y - 6).join() === GLOW.join());
  expect(glow).toEqual(seats.map((_, seat) => seat < passengers - 1));
});

test('the bus stays inside its canvas', async () => {
  const { at } = await draw(<BusDrawing passengers={10} glowing={10} />);
  const { left, top, width, height } = AROUND_BUS;
  for (let y = 0; y < 800; y++) {
    for (const x of [left - 1, left + width + 1]) expect(at(x, y)[3]).toBe(0);
  }
  for (let x = 0; x < 1280; x++) {
    for (const y of [top - 1, top + height + 1]) expect(at(x, y)[3]).toBe(0);
  }
});

test('a passenger stays inside its box, also when it waves', async () => {
  const { Group } = headless;
  for (const ms of [undefined, 0, 204, 613]) {
    const waving = ms === undefined ? undefined : ({ get: () => ms } as SharedValue<number>);
    const { at } = await draw(
      <Group transform={[{ translateX: 100 }, { translateY: 100 }]}>
        <Figure passenger={0} waving={waving} />
      </Group>,
      { width: 200, height: 200 },
    );
    for (let y = 0; y < 200; y++) {
      for (let x = 0; x < 200; x++) {
        const isIn =
          x >= 100 + FIGURE.left &&
          x < 100 + FIGURE.right &&
          y >= 100 + FIGURE.top &&
          y < 100 + FIGURE.bottom;
        if (!isIn && at(x, y)[3] > 0) throw new Error(`outside at ${x}, ${y} for ${ms}`);
      }
    }
  }
});

test('the raised arm is seen beside the head all the time, and in front of it', async () => {
  const { Group } = headless;
  const DARK = [52, 73, 90, 255];
  for (const ms of [0, 204, 613]) {
    const waving = { get: () => ms } as SharedValue<number>;
    const { at } = await draw(
      <Group transform={[{ translateX: 100 }, { translateY: 100 }]}>
        <Figure passenger={0} waving={waving} />
      </Group>,
      { width: 200, height: 200 },
    );
    // Higher than the shoulder, and outside the head with its line; the antenna is left of it.
    let beside = 0;
    for (let y = 51; y < 100; y++) {
      for (let x = 112; x < 146; x++) {
        const isOutside = Math.hypot(x - 100, y - 100) > 33;
        if (isOutside && at(x, y).join() === DARK.join()) beside++;
      }
    }
    expect(beside).toBeGreaterThan(80); // most of a line of 7 x 20
    expect(at(129, 104)).toEqual(DARK); // on the edge of the head
  }
});

test('the sea is below the road', async () => {
  const { at } = await draw(<SeaDrawing />);
  expect(at(640, 750)).toEqual([46, 143, 192, 255]);
  expect(at(640, 450)).toEqual([246, 223, 166, 255]);
  expect(at(640, 250)).toEqual([0, 0, 0, 0]); // the sky of the screen
});
