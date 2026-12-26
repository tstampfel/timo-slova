import { BridgeDrawing, PICTURE } from './BridgePicture';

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

const BANK = [124, 199, 166, 255];
const WATER = [46, 143, 192, 255];
const TIN = [195, 208, 216, 255]; // Timo's head

test('Timo stands on the left bank, and the river is well seen', async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: false });
  const init = jest.requireActual('canvaskit-wasm/bin/full/canvaskit');
  Object.assign(globalThis, { CanvasKit: await init({}) });
  const headless: Headless = jest.requireMock('@shopify/react-native-skia');
  const { width, height } = PICTURE;
  const surface = headless.makeOffscreenSurface(width, height);
  const image = await headless.drawOffscreen(surface, <BridgeDrawing />);
  const pixels = image.readPixels() as Uint8Array;
  const at = (x: number, y: number) => [
    ...pixels.slice((y * width + x) * 4, (y * width + x) * 4 + 4),
  ];
  const column = (x: number) => Array.from({ length: height }, (_, y) => at(x, y).join());

  const timo = column(36); // through his middle
  const head = timo.indexOf(TIN.join());
  expect(head).toBeGreaterThan(0);
  expect(timo.indexOf(BANK.join())).toBeGreaterThan(head);
  // A fifth of the height, in the middle of the river.
  const water = column(140).filter((colour) => colour === WATER.join());
  expect(water.length).toBeGreaterThan(height / 5);
});
