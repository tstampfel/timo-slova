import type { SkFont } from '@shopify/react-native-skia';
import { readFileSync } from 'node:fs';
import type { ReactElement } from 'react';
import type { SharedValue } from 'react-native-reanimated';

import { digits } from '../../content/numbers';
import { letters } from '../../content/letters';
import { Arrow, CARD, Demo, Letter, StartDot, WritingLines } from './GuideDrawings';

// Draws the real guides with Skia's web build, as in src/timo/timo.test.tsx.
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

const FONT_FILE = 'node_modules/@expo-google-fonts/baloo-2/800ExtraBold/Baloo2_800ExtraBold.ttf';
const EMPTY = [0, 0, 0, 0];
const DOT = [255, 197, 51, 255];
const DEMO = [240, 86, 63, 255];
const ARROW = [91, 147, 181, 255];

const T = letters.find(({ id }) => id === 'T')!.strokes; // down the middle, then the top bar
const glyphs = [...letters, ...digits];

let headless: Headless;
let font: SkFont;

async function draw(picture: ReactElement) {
  const surface = headless.makeOffscreenSurface(CARD.width, CARD.height);
  const image = await headless.drawOffscreen(surface, picture);
  const pixels = image.readPixels() as Uint8Array;
  const pixel = (left: number, top: number) => {
    const start = (Math.round(top) * CARD.width + Math.round(left)) * 4;
    return [...pixels.slice(start, start + 4)];
  };
  // Colour at a point in writing units, moved by some pixels.
  const at = (x: number, y: number, dx = 0, dy = 0) =>
    pixel(184 + x * 4.4 + dx, 104 + y * 4.4 + dy);
  return { pixels, at };
}

function drawDemo(progress: number, still = false) {
  const value = { value: progress, get: () => progress } as SharedValue<number>;
  return draw(<Demo strokes={T} progress={value} still={still} />);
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
  font = Skia.Font(typeface!, 32);
});

test('the writing lines are at y = 0 and y = 100', async () => {
  const { at } = await draw(<WritingLines />);
  expect(at(50, 0)).toEqual([140, 185, 214, 255]);
  expect(at(50, 100)).toEqual([140, 185, 214, 255]);
  expect(at(50, 25)).toEqual(EMPTY);
});

test('the wide path is 64 wide and the shadow 30 and fainter', async () => {
  const wide = await draw(<Letter strokes={T} look="wide" />);
  const shadow = await draw(<Letter strokes={T} look="shadow" />);
  expect(wide.at(50, 50, 29)).toEqual([217, 236, 245, 255]);
  expect(wide.at(50, 50, 35)).toEqual(EMPTY);
  expect(shadow.at(50, 50, 12)[3]).toBe(153);
  expect(shadow.at(50, 50, 18)).toEqual(EMPTY);
});

test.each(glyphs)('$id: every stroke gets a dot with its number', async ({ strokes }) => {
  for (const [i, stroke] of strokes.entries()) {
    const [, x, y] = /^M(-?[\d.]+) (-?[\d.]+)/.exec(stroke.path)!.map(Number);
    const blank = await draw(<StartDot stroke={stroke} number={i + 1} font={null} />);
    const numbered = await draw(<StartDot stroke={stroke} number={i + 1} font={font} />);
    expect(blank.at(x, y)).toEqual(DOT);
    expect(blank.at(x, y, 24)).toEqual(DOT);
    expect(blank.at(x, y, 30)).toEqual(EMPTY);

    // The number is in the middle of the dot.
    let [left, right, top, bottom] = [99, -99, 99, -99];
    for (let dy = -30; dy <= 30; dy++) {
      for (let dx = -30; dx <= 30; dx++) {
        if (numbered.at(x, y, dx, dy).join() === blank.at(x, y, dx, dy).join()) continue;
        [left, right] = [Math.min(left, dx), Math.max(right, dx)];
        [top, bottom] = [Math.min(top, dy), Math.max(bottom, dy)];
      }
    }
    expect(Math.abs(left + right) / 2).toBeLessThan(3);
    expect(Math.abs(top + bottom) / 2).toBeLessThan(3);
  }
});

test('the arrow points along the stroke', async () => {
  const down = await draw(<Arrow stroke={T[0]} />);
  expect(down.at(50, 20, -10, -10)).toEqual(ARROW);
  expect(down.at(50, 20, 10, -10)).toEqual(ARROW);
  const right = await draw(<Arrow stroke={T[1]} />);
  expect(right.at(30, 0, -10, -10)).toEqual(ARROW);
  expect(right.at(30, 0, -10, 10)).toEqual(ARROW);
});

test('a stroke shorter than 25 units gets no arrow', async () => {
  const { pixels } = await draw(<Arrow stroke={{ path: 'M64 10 L52 23' }} />);
  expect(pixels.some((value) => value > 0)).toBe(false);
});

test('the arrowhead has a light edge, so it shows on accepted ink', async () => {
  const { at } = await draw(<Arrow stroke={T[0]} />);
  // 7 pixels past the end of each wing: outside the blue line, inside its edge.
  expect(at(50, 20, -21, -21)).toEqual([217, 236, 245, 255]);
  expect(at(50, 20, 21, -21)).toEqual([217, 236, 245, 255]);
});

describe('the demo', () => {
  test('starts empty', async () => {
    expect((await drawDemo(0)).pixels.some((value) => value > 0)).toBe(false);
  });

  test('draws one stroke after the other', async () => {
    const first = await drawDemo(0.5);
    expect(first.at(50, 40)).toEqual(DEMO);
    expect(first.at(50, 60)).toEqual(EMPTY);
    expect(first.at(12, 0)).toEqual(EMPTY);

    const second = await drawDemo(1.5);
    expect(second.at(50, 98)).toEqual(DEMO);
    expect(second.at(12, 0)).toEqual(DEMO);
    expect(second.at(88, 0)).toEqual(EMPTY);

    expect((await drawDemo(2)).at(88, 0)).toEqual(DEMO);
  });

  test('without motion shows each stroke whole, still one after the other', async () => {
    const first = await drawDemo(0.1, true);
    expect(first.at(50, 98)).toEqual(DEMO);
    expect(first.at(12, 0)).toEqual(EMPTY);
    expect((await drawDemo(1.1, true)).at(88, 0)).toEqual(DEMO);
  });
});
