import type { SkFont } from '@shopify/react-native-skia';
import { readFileSync } from 'node:fs';
import type { ReactElement } from 'react';
import type { SharedValue } from 'react-native-reanimated';

import type { Mood } from '../types';
import { BOX, OVERHANG, POSES } from './poses';
import { Robot } from './Robot';

// Draws the real robot with Skia's web build, so no device is needed.
// Paint is left out on purpose: nested paints are drawn in another order on Android than here,
// so a robot that uses one could pass these tests and still look wrong on the tablet.
jest.mock('@shopify/react-native-skia', () => ({
  ...jest.requireActual('@shopify/react-native-skia/lib/commonjs/headless'),
  Paint: undefined,
}));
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

const MOODS = Object.keys(POSES) as Mood[];
const FONT_FILE = 'node_modules/@expo-google-fonts/baloo-2/800ExtraBold/Baloo2_800ExtraBold.ttf';
const PANEL_LETTERS = [
  ...['A', 'M', 'T', 'Č', 'Ć', 'Š', 'Ž', 'Đ', 'LJ', 'NJ', 'DŽ'],
  ...['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '?'],
];

let headless: Headless;
let font: SkFont;
let empty: Awaited<ReturnType<typeof draw>>;

function still<T>(value: T): SharedValue<T> {
  return { value, get: () => value } as SharedValue<T>;
}

async function draw(mood: Mood, letter: string, { scale = 1, blinking = false } = {}) {
  const width = (BOX.width + 2 * OVERHANG) * scale;
  const height = BOX.height * scale;
  const surface = headless.makeOffscreenSurface(width, height);
  const { Group } = headless;
  const picture: ReactElement = (
    <Group transform={[{ scale }, { translateX: OVERHANG }]}>
      <Robot mood={mood} letter={letter} font={font} turn={still(0)} blinking={still(blinking)} />
    </Group>
  );
  const image = await headless.drawOffscreen(surface, picture);
  const pixels = image.readPixels() as Uint8Array;
  // Colour at a point of the design's box, as [red, green, blue, alpha].
  const at = (x: number, y: number) => {
    const start = (Math.round(y * scale) * width + Math.round((x + OVERHANG) * scale)) * 4;
    return [...pixels.slice(start, start + 4)];
  };
  return { pixels, at };
}

beforeAll(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: false });
  const init = jest.requireActual('canvaskit-wasm/bin/full/canvaskit');
  Object.assign(globalThis, { CanvasKit: await init({}) });
  headless = jest.requireMock('@shopify/react-native-skia');
  const { Skia } = headless.getSkiaExports();
  const typeface = Skia.Typeface.MakeFreeTypeFaceFromData(
    Skia.Data.fromBytes(new Uint8Array(readFileSync(FONT_FILE))),
  );
  font = Skia.Font(typeface!, 40);
  empty = await draw('idle', '', { scale: 2 });
});

test('each of the seven moods looks different', async () => {
  const pictures = new Set<string>();
  for (const mood of MOODS) {
    pictures.add(Buffer.from((await draw(mood, 'T')).pixels).toString('base64'));
  }
  expect(pictures.size).toBe(7);
});

test.each(MOODS)('%s: nothing is cut off at the edges of the canvas', async (mood) => {
  const { at } = await draw(mood, 'T');
  const edge: number[] = [];
  for (let y = 0; y < BOX.height; y++) {
    edge.push(at(-OVERHANG, y)[3], at(BOX.width + OVERHANG - 1, y)[3]);
  }
  for (let x = -OVERHANG; x < BOX.width + OVERHANG; x++) {
    edge.push(at(x, 0)[3], at(x, BOX.height - 1)[3]);
  }
  expect(Math.max(...edge)).toBe(0);
});

test.each(PANEL_LETTERS)('%s is in the font and stays inside the chest panel', async (letter) => {
  expect(font.getGlyphIDs(letter)).not.toContain(0);

  const drawn = await draw('idle', letter, { scale: 2 });
  let inside = 0;
  let outside = 0;
  for (let y = 180; y < 260; y += 0.5) {
    for (let x = 60; x < 180; x += 0.5) {
      if (drawn.at(x, y).join() === empty.at(x, y).join()) continue;
      // The panel's frame is 4 wide and centred on 74-130 x 190-248.
      if (x >= 76 && x < 128 && y >= 192 && y < 246) inside++;
      else outside++;
    }
  }
  expect(inside).toBeGreaterThan(100);
  expect(outside).toBe(0);
});

test('a blink closes the eyes', async () => {
  const pupil = [18, 48, 74, 255];
  expect((await draw('idle', 'T')).at(88, 106)).toEqual(pupil);
  expect((await draw('idle', 'T', { blinking: true })).at(88, 102)).not.toEqual(pupil);
});

test('the cogs stop when he sleeps and turn faster when he thinks or cheers', () => {
  expect(POSES.sleepy.cogSpeed).toBe(0);
  expect(POSES.think.cogSpeed).toBeGreaterThan(POSES.idle.cogSpeed);
  expect(POSES.cheer.cogSpeed).toBeGreaterThan(POSES.idle.cogSpeed);
});
