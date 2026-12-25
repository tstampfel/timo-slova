import { COLORS, SHAPES } from './pieces';
import { CELL, Sheet, SHEET } from './Sheet';

// Draws the real shapes with Skia's web build, as in src/timo/timo.test.tsx.
jest.mock('@shopify/react-native-skia', () =>
  jest.requireActual('@shopify/react-native-skia/lib/commonjs/headless'),
);
// Jest resolves files for native, where Skia would look for its native module.
jest.mock('@shopify/react-native-skia/lib/commonjs/sksg/Container', () =>
  jest.requireActual('@shopify/react-native-skia/lib/commonjs/sksg/Container.js'),
);

type Headless = typeof import('@shopify/react-native-skia/lib/typescript/src/headless');

test('every shape is in its cell in every colour, and does not touch the next one', async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: false });
  const init = jest.requireActual('canvaskit-wasm/bin/full/canvaskit');
  Object.assign(globalThis, { CanvasKit: await init({}) });
  const headless: Headless = jest.requireMock('@shopify/react-native-skia');
  const surface = headless.makeOffscreenSurface(SHEET.width, SHEET.height);
  const pixels = (await headless.drawOffscreen(surface, <Sheet />)).readPixels() as Uint8Array;
  const at = (x: number, y: number) => {
    const start = (y * SHEET.width + x) * 4;
    return [...pixels.slice(start, start + 4)];
  };

  SHAPES.forEach((shape, row) =>
    COLORS.forEach((color, column) => {
      const [left, top] = [column * CELL, row * CELL];
      const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
      const middle = at(left + CELL / 2, top + CELL / 2);
      // A cog and a nut have a hole.
      expect(middle).toEqual(shape === 'cog' || shape === 'nut' ? [0, 0, 0, 0] : [...rgb, 255]);
      expect(at(left + CELL / 2, top + CELL / 2 + 24)).toEqual(
        shape === 'star' ? expect.anything() : [...rgb, 255],
      );
      for (let i = 0; i < CELL; i++) {
        expect(at(left + i, top)[3] + at(left, top + i)[3]).toBe(0);
      }
    }),
  );
});
