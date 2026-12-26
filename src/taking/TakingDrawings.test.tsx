import type { ReactElement } from 'react';
import type { SharedValue } from 'react-native-reanimated';

import { SceneDrawing } from '../word/SceneDrawing';
import { SCENE } from '../word/scenes';
import { pieces, TABLE } from './layout';
import { MouseDrawing, Pieces } from './TakingDrawings';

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

async function draw({ width, height }: typeof SCENE, drawing: ReactElement) {
  const image = await headless.drawOffscreen(headless.makeOffscreenSurface(width, height), drawing);
  const pixels = image.readPixels() as Uint8Array;
  const at = (x: number, y: number) => {
    const start = (Math.round(y) * width + Math.round(x)) * 4;
    return [...pixels.slice(start, start + 4)];
  };
  return { image, at };
}
const time = (ms: number) => ({ value: ms, get: () => ms }) as SharedValue<number>;

beforeAll(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: false });
  const init = jest.requireActual('canvaskit-wasm/bin/full/canvaskit');
  Object.assign(globalThis, { CanvasKit: await init({}) });
  headless = jest.requireMock('@shopify/react-native-skia');
});

const YELLOW = [255, 197, 51, 255];
const NOTHING = [0, 0, 0, 0];

test('the last pieces are gone, and only the first ones glow', async () => {
  const { at } = await draw(TABLE, <Pieces count={5} taken={2} glowing={1} />);
  const places = pieces(5);
  expect(places.map(({ x, y }) => at(x, y).join() === YELLOW.join())).toEqual([
    true,
    true,
    true,
    false,
    false,
  ]);
  for (const { x, y } of places.slice(3)) expect(at(x, y)).toEqual(NOTHING);
  // Just outside the outline, below the middle.
  const below = places.map(({ x, y, scale }) => at(x, y + 34 * scale));
  expect(below[0]).toEqual([244, 129, 61, 255]);
  for (const colour of below.slice(1, 3)) expect(colour).toEqual(NOTHING);
});

test('the mouse is the one of the word MIŠ, without the ground and the cheese', async () => {
  const mouse = await draw(SCENE, <MouseDrawing full={false} ms={time(0)} />);
  const word = await draw(SCENE, <SceneDrawing word="MIŠ" finished ms={time(0)} />);
  for (const [x, y] of [
    [174, 90],
    [174, 136],
    [250, 180],
    [120, 76],
  ]) {
    expect(mouse.at(x, y)).toEqual(word.at(x, y));
    expect(mouse.at(x, y)).not.toEqual(NOTHING);
  }
  expect(mouse.at(70, 172)).toEqual(NOTHING);
  expect(mouse.at(20, 230)).toEqual(NOTHING);
});

test('at the end it rubs its belly', async () => {
  const around = async (full: boolean, ms: number) => {
    const { at } = await draw(SCENE, <MouseDrawing full={full} ms={time(ms)} />);
    return Array.from({ length: 40 }, (_, i) => at(236, 160 + i).join());
  };
  expect(await around(true, 0)).not.toEqual(await around(false, 0));
  expect(await around(true, 250)).not.toEqual(await around(true, 0));
});
