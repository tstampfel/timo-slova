import { WORLDS } from '../map/lettersMap';
import { partsOf } from './parts';
import { Workshop } from './WorkshopDrawings';

// Draws the real workshop with Skia's web build, as in src/timo/timo.test.tsx.
jest.mock('@shopify/react-native-skia', () =>
  jest.requireActual('@shopify/react-native-skia/lib/commonjs/headless'),
);
// Jest resolves files for native, where Skia would look for its native module.
jest.mock('@shopify/react-native-skia/lib/commonjs/sksg/Container', () =>
  jest.requireActual('@shopify/react-native-skia/lib/commonjs/sksg/Container.js'),
);
// As with reduced motion: the part hangs at its place at once. Effects do not run here.
jest.mock('react-native-reanimated', () => {
  const still = (value: unknown) => ({
    value,
    get: () => value,
    set: () => {},
    _isReanimatedSharedValue: true,
  });
  return {
    useReducedMotion: () => true,
    useSharedValue: still,
    useDerivedValue: (read: () => unknown) => still(read()),
    withTiming: (value: number) => value,
  };
});

type Headless = typeof import('@shopify/react-native-skia/lib/typescript/src/headless');
let headless: Headless;

const [WIDTH, HEIGHT] = [1280, 800];

async function draw(world: (typeof WORLDS)[number], on: number, hangs = true) {
  const surface = headless.makeOffscreenSurface(WIDTH, HEIGHT);
  const parts = partsOf(world);
  const image = await headless.drawOffscreen(
    surface,
    <Workshop
      world={world}
      parts={parts.slice(0, on)}
      next={hangs ? parts[on] : undefined}
      flying={false}
      width={WIDTH}
    />,
  );
  return { image, pixels: image.readPixels() as Uint8Array };
}

beforeAll(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: false });
  const init = jest.requireActual('canvaskit-wasm/bin/full/canvaskit');
  Object.assign(globalThis, { CanvasKit: await init({}) });
  headless = jest.requireMock('@shopify/react-native-skia');
});

const cases = [WORLDS[0], WORLDS[1], WORLDS[6]].flatMap((world) =>
  partsOf(world).map((part, on) => [world.name, part, world, on] as const),
);

test.each(cases)('%s: %s hangs beside the card and above its name', async (_, __, world, on) => {
  const { pixels } = await draw(world, on);
  const { pixels: without } = await draw(world, on, false);
  const right: number[] = [];
  const bottom: number[] = [];
  // Right of the card, the arrow aside. The name begins at 438.
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 945; x < WIDTH; x++) {
      const at = (y * WIDTH + x) * 4 + 3;
      if (pixels[at] === without[at]) continue;
      right.push(x);
      bottom.push(y);
    }
  }
  expect(right.length).toBeGreaterThan(0);
  expect(Math.max(...right)).toBeLessThan(1250);
  expect(Math.max(...bottom)).toBeLessThan(438);
});
