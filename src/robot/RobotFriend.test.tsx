import type { ReactElement } from 'react';
import type { SharedValue } from 'react-native-reanimated';

import { WORLDS } from '../map/lettersMap';
import { PART_BOXES, ROBOT } from './drawings';
import { type PartName, partsOf } from './parts';
import { RobotFriend, RobotPart } from './RobotFriend';

// Draws the real robots with Skia's web build, as in src/timo/timo.test.tsx.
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
let headless: Headless;

const AROUND = 20;

/** Draws around the box ROBOT, and says which box the drawing fills. */
async function draw(picture: ReactElement) {
  const width = ROBOT.width + 2 * AROUND;
  const height = ROBOT.height + 2 * AROUND;
  const surface = headless.makeOffscreenSurface(width, height);
  const { Group } = headless;
  const image = await headless.drawOffscreen(
    surface,
    <Group transform={[{ translateX: AROUND - ROBOT.x }, { translateY: AROUND - ROBOT.y }]}>
      {picture}
    </Group>,
  );
  const pixels = image.readPixels() as Uint8Array;
  const xs: number[] = [];
  const ys: number[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (pixels[(y * width + x) * 4 + 3] === 0) continue;
      xs.push(x - AROUND + ROBOT.x);
      ys.push(y - AROUND + ROBOT.y);
    }
  }
  const at = (x: number, y: number) => {
    const start = ((y + AROUND - ROBOT.y) * width + x + AROUND - ROBOT.x) * 4;
    return [...pixels.slice(start, start + 3)];
  };
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  return { image, at, left, top, right: Math.max(...xs) + 1, bottom: Math.max(...ys) + 1 };
}

type Box = { x: number; y: number; width: number; height: number };
function expectInside(drawn: Awaited<ReturnType<typeof draw>>, box: Box) {
  expect(drawn.left).toBeGreaterThanOrEqual(box.x);
  expect(drawn.top).toBeGreaterThanOrEqual(box.y);
  expect(drawn.right).toBeLessThanOrEqual(box.x + box.width);
  expect(drawn.bottom).toBeLessThanOrEqual(box.y + box.height);
}

beforeAll(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: false });
  const init = jest.requireActual('canvaskit-wasm/bin/full/canvaskit');
  Object.assign(globalThis, { CanvasKit: await init({}) });
  headless = jest.requireMock('@shopify/react-native-skia');
});

test('the seven robots have their own body colours', async () => {
  const colors: string[] = [];
  for (const world of WORLDS) {
    const { at } = await draw(<RobotFriend world={world} parts={partsOf(world)} />);
    colors.push(
      at(-45, 75)
        .map((part) => part.toString(16).padStart(2, '0'))
        .join('')
        .toUpperCase(),
    );
  }
  expect(colors).toEqual(['E5533D', '2E8FC0', '1F8A6D', 'FFC533', '7F5AA8', 'F7A8B8', '7FE3D0']);
});

test('with every part, from the first to the last, the robot is the same size', async () => {
  for (const world of WORLDS) {
    const parts = partsOf(world);
    for (let count = 0; count <= parts.length; count++) {
      expectInside(await draw(<RobotFriend world={world} parts={parts.slice(0, count)} />), ROBOT);
    }
  }
});

test.each(Object.keys(PART_BOXES) as PartName[])('%s stays inside its box', async (part) => {
  expectInside(await draw(<RobotPart world={WORLDS[0]} part={part} />), PART_BOXES[part]);
});

test('the eyes are closed until the robot is awake, and then it smiles', async () => {
  const [raketa] = WORLDS;
  const asleep = await draw(<RobotFriend world={raketa} parts={partsOf(raketa)} />);
  const awake = await draw(<RobotFriend world={raketa} parts={partsOf(raketa)} awake />);
  const LIGHT = [127, 227, 208];
  expect(asleep.at(-26, -85)).toEqual(LIGHT);
  expect(awake.at(-26, -85)).not.toEqual(LIGHT);
  expect(asleep.at(0, -52)).not.toEqual(LIGHT);
  expect(awake.at(0, -52)).toEqual(LIGHT);
});

test('the right arm hangs at 0 and is raised at -1.6', async () => {
  const [raketa] = WORLDS;
  const handAt = async (angle: number) => {
    const arm = { value: angle, get: () => angle } as SharedValue<number>;
    const { at } = await draw(<RobotFriend world={raketa} parts={partsOf(raketa)} arm={arm} />);
    const isHand = (x: number, y: number) => at(x, y).join() === '143,166,181';
    return { down: isHand(112, 68), up: isHand(118, -44) };
  };
  expect(await handAt(0)).toEqual({ down: true, up: false });
  expect(await handAt(-1.6)).toEqual({ down: false, up: true });
});
