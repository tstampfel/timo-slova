import type { ReactElement } from 'react';
import type { SharedValue } from 'react-native-reanimated';

import { words } from '../../content/words';
import { SceneDrawing } from './SceneDrawing';
import { SCENE, scenes } from './scenes';

// Draws the real scenes with Skia's web build, as in src/reward/RewardDrawings.test.tsx.
jest.mock('@shopify/react-native-skia', () =>
  jest.requireActual('@shopify/react-native-skia/lib/commonjs/headless'),
);
jest.mock('@shopify/react-native-skia/lib/commonjs/sksg/Container', () =>
  jest.requireActual('@shopify/react-native-skia/lib/commonjs/sksg/Container.js'),
);
jest.mock('react-native-reanimated', () => ({
  useDerivedValue: (read: () => unknown) => {
    const value = read();
    return { value, get: () => value, _isReanimatedSharedValue: true };
  },
}));

type Headless = typeof import('@shopify/react-native-skia/lib/typescript/src/headless');
let headless: Headless;

const RED = [229, 83, 61, 255];
const YELLOW = [255, 197, 51, 255];
const MINT = [127, 227, 208, 255];
const ids = words.map(({ id }) => id);

async function draw(id: string, ms: number, finished = true) {
  const { width, height } = SCENE;
  const time = { value: ms, get: () => ms } as SharedValue<number>;
  const drawing: ReactElement = <SceneDrawing word={id} finished={finished} ms={time} />;
  const image = await headless.drawOffscreen(headless.makeOffscreenSurface(width, height), drawing);
  const pixels = image.readPixels() as Uint8Array;
  const at = (x: number, y: number) => {
    const start = (Math.round(y) * width + Math.round(x)) * 4;
    return [...pixels.slice(start, start + 4)];
  };
  return { pixels, at };
}

beforeAll(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: false });
  const init = jest.requireActual('canvaskit-wasm/bin/full/canvaskit');
  Object.assign(globalThis, { CanvasKit: await init({}) });
  headless = jest.requireMock('@shopify/react-native-skia');
});

test('every word has a scene', () => {
  expect(Object.keys(scenes)).toEqual(ids);
});

// Points of the owner's drawings and their colours.
test.each<[string, string, [number, number], number[]]>([
  ['TATA', 'the big robot', [100, 170], [159, 184, 200, 255]],
  ['TATA', 'the small robot', [282, 201], [195, 208, 216, 255]],
  ['TATA', 'the red heart', [204, 62], RED],
  ['MAMA', 'the big robot', [320, 170], [242, 201, 184, 255]],
  ['MAMA', 'the small robot', [138, 201], [195, 208, 216, 255]],
  ['MAMA', 'the pink heart', [176, 30], [247, 168, 184, 255]],
  ['TIMO', 'the nose of the rocket', [370, 120], RED],
  ['TIMO', 'the flame', [50, 120], YELLOW],
  ['TIMO', 'the window', [226, 68], [191, 228, 242, 255]],
  ['ATOM', 'the middle', [210, 121], YELLOW],
  ['ATOM', 'the ball on the blue ring', [390, 120], MINT],
  ['ATOM', 'the ball on the red ring', [157, 21], MINT],
  ['ATOM', 'the ball on the yellow ring', [157, 219], MINT],
])('%s starts as it is drawn: %s', async (id, _what, [x, y], color) => {
  expect((await draw(id, 0)).at(x, y)).toEqual(color);
});

test.each(ids)(
  '%s is pale until the word is finished, and as light where parts overlap',
  async (id) => {
    const pale = await draw(id, 0, false);
    const alphas = pale.pixels.filter((_, i) => i % 4 === 3);
    expect(Math.max(...alphas)).toBeGreaterThan(40);
    expect(Math.max(...alphas)).toBeLessThan(100);
  },
);

test.each(ids)('%s moves when the word is finished', async (id) => {
  const [first, ...later] = await Promise.all([0, 700, 1900].map((ms) => draw(id, ms)));
  for (const { pixels } of later) expect(Buffer.compare(first.pixels, pixels)).not.toBe(0);
});

test('the balls of the atom stay on their rings', async () => {
  // A quarter of the way round, the ball of the blue ring is at its lowest point.
  const quarter = await draw('ATOM', 1000);
  expect(quarter.at(210, 170)).toEqual(MINT);
});

test('the rocket flies out on the right and comes back from the left to its place', async () => {
  const filled = async (ms: number) => {
    const { at } = await draw('TIMO', ms);
    return Array.from({ length: SCENE.width }, (_, x) => x).filter((x) => at(x, 120)[3] > 0);
  };
  const leaving = await filled(2000);
  expect(leaving[0]).toBeGreaterThan(60);
  expect(leaving.at(-1)).toBe(SCENE.width - 1);
  const coming = await filled(3800);
  expect(coming[0]).toBe(0);
  expect(coming.at(-1)).toBeLessThan(380);
  expect((await draw('TIMO', 5000)).at(370, 120)).toEqual(RED);
});
