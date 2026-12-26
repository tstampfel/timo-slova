import type { ReactElement } from 'react';
import type { SharedValue } from 'react-native-reanimated';

import { robots } from '../../content/robots';
import { SCENE } from '../word/scenes';
import { MovingRobot, RobotScene } from './RobotScene';

// Draws the real robots with Skia's web build, as in src/word/SceneDrawing.test.tsx.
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

const clock = (ms: number) => ({ value: ms, get: () => ms }) as SharedValue<number>;

async function draw(picture: ReactElement) {
  const { width, height } = SCENE;
  const surface = headless.makeOffscreenSurface(width, height);
  const pixels = (await headless.drawOffscreen(surface, picture)).readPixels() as Uint8Array;
  const at = (x: number, y: number) => [
    ...pixels.slice((y * width + x) * 4, (y * width + x) * 4 + 4),
  ];
  return { at };
}

beforeAll(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: false });
  const init = jest.requireActual('canvaskit-wasm/bin/full/canvaskit');
  Object.assign(globalThis, { CanvasKit: await init({}) });
  headless = jest.requireMock('@shopify/react-native-skia');
});

test.each(robots)('$name.id never leaves its scene while it dances', async ({ world }) => {
  for (let ms = 0; ms <= 3000; ms += 125) {
    const { at } = await draw(<RobotScene world={world} dancing ms={clock(ms)} />);
    const edge = [
      ...Array.from({ length: SCENE.width }, (_, x) => [at(x, 0), at(x, SCENE.height - 1)]),
      ...Array.from({ length: SCENE.height }, (_, y) => [at(0, y), at(SCENE.width - 1, y)]),
    ].flat();
    expect(edge.every(([, , , alpha]) => alpha === 0)).toBe(true);
  }
});

test('its right arm hangs while it sleeps, and is raised when it says hello', async () => {
  const { Group } = headless;
  const robot = (stage: 'asleep' | 'greeting') => (
    <Group transform={[{ translateX: 210 }, { translateY: 145 }, { scale: 0.54 }]}>
      <MovingRobot world="Raketa" stage={stage} ms={clock(0)} />
    </Group>
  );
  const hand = { x: 210 + Math.round(112 * 0.54), y: 145 + Math.round(68 * 0.54) };
  expect((await draw(robot('asleep'))).at(hand.x, hand.y)[3]).toBe(255);
  expect((await draw(robot('greeting'))).at(hand.x, hand.y)[3]).toBe(0);
});
