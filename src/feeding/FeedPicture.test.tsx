import { FeedDrawing, PICTURE } from './FeedPicture';

// Draws with Skia's web build, as in src/word/SceneDrawing.test.tsx.
jest.mock('@shopify/react-native-skia', () =>
  jest.requireActual('@shopify/react-native-skia/lib/commonjs/headless'),
);
jest.mock('@shopify/react-native-skia/lib/commonjs/sksg/Container', () =>
  jest.requireActual('@shopify/react-native-skia/lib/commonjs/sksg/Container.js'),
);
jest.mock('react-native-reanimated', () => {
  const still = (value: unknown) => ({ value, get: () => value, _isReanimatedSharedValue: true });
  return {
    useDerivedValue: (read: () => unknown) => still(read()),
    useSharedValue: still,
  };
});

type Headless = typeof import('@shopify/react-native-skia/lib/typescript/src/headless');

test('the cogs are beside his head, and nothing is cut off at the right', async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: false });
  const init = jest.requireActual('canvaskit-wasm/bin/full/canvaskit');
  Object.assign(globalThis, { CanvasKit: await init({}) });
  const headless: Headless = jest.requireMock('@shopify/react-native-skia');
  const { width, height } = PICTURE;
  expect(width).toBeLessThanOrEqual(340);
  expect(height).toBeLessThanOrEqual(180);
  const surface = headless.makeOffscreenSurface(width, height);
  const image = await headless.drawOffscreen(surface, <FeedDrawing />);
  const pixels = image.readPixels() as Uint8Array;
  const alphaAt = (x: number, y: number) => pixels[(y * width + x) * 4 + 3];
  const drawn = (x: number) =>
    Array.from({ length: height }, (_, y) => alphaAt(x, y)).some(Boolean);
  expect(drawn(120)).toBe(true);
  expect(drawn(288)).toBe(true);
  expect(drawn(width - 1)).toBe(false);
});
