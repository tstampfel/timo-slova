import type { ComponentProps, ReactElement } from 'react';
import type { SharedValue } from 'react-native-reanimated';

import { letters } from '../../content/letters';
import { digits } from '../../content/numbers';
import type { Glyph } from '../types';
import { LessonCanvas } from './LessonCanvas';

// Draws the layers of the lesson canvas on one surface, in their real order. Each canvas and view
// is just its children, and the ink is the accepted strokes drawn exactly on their paths.
jest.mock('@shopify/react-native-skia', () => {
  const headless = jest.requireActual('@shopify/react-native-skia/lib/commonjs/headless');
  const Canvas = ({ children }: { children: ReactElement }) => children;
  return { ...headless, Canvas, useFont: () => null };
});
jest.mock('@shopify/react-native-skia/lib/commonjs/sksg/Container', () =>
  jest.requireActual('@shopify/react-native-skia/lib/commonjs/sksg/Container.js'),
);
jest.mock('react-native', () => ({
  StyleSheet: { create: (styles: unknown) => styles },
  View: ({ children }: { children: ReactElement }) => children,
}));
jest.mock('react-native-worklets', () => ({}));
jest.mock('react-native-reanimated', () => {
  const still = (value: unknown) => ({ value, get: () => value, _isReanimatedSharedValue: true });
  return {
    // The only size here is the one the canvas measures: the card of the design.
    useSharedValue: (initial: unknown) =>
      still(typeof initial === 'object' ? { width: 808, height: 648 } : initial),
    useDerivedValue: (read: () => unknown) => still(read()),
  };
});
jest.mock('./WritingCanvas', () => ({ WritingCanvas: () => mockInk }));

type Headless = typeof import('@shopify/react-native-skia/lib/typescript/src/headless');

const ARROW = [91, 147, 181, 255].join();
const DOT = [255, 197, 51, 255].join();
const INK = [31, 138, 109, 255].join();

const idle = { value: false, get: () => false } as SharedValue<boolean>;

let headless: Headless;
let mockInk: ReactElement | null = null;

beforeAll(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: false });
  const init = jest.requireActual('canvaskit-wasm/bin/full/canvaskit');
  Object.assign(globalThis, { CanvasKit: await init({}) });
  headless = jest.requireMock('@shopify/react-native-skia');
});

/** One stroke, in the trace step unless told otherwise. If inked, every stroke before it is accepted. */
async function drawTrace(
  glyph: Glyph,
  stroke: number,
  inked: boolean,
  props: Partial<ComponentProps<typeof LessonCanvas>> = {},
) {
  const { Group, Path } = headless;
  mockInk = inked ? (
    <Group transform={[{ translateX: 184 }, { translateY: 104 }, { scale: 4.4 }]}>
      {glyph.strokes.slice(0, stroke).map(({ path }) => (
        <Path
          key={path}
          path={path}
          style="stroke"
          strokeWidth={30 / 4.4}
          strokeCap="round"
          color="#1F8A6D"
        />
      ))}
    </Group>
  ) : null;
  const image = await headless.drawOffscreen(
    headless.makeOffscreenSurface(808, 648),
    <LessonCanvas
      glyph={glyph}
      lesson={{ step: 'trace', stroke, misses: 0 }}
      lines={[]}
      onLine={() => {}}
      takesInk
      drawing={idle}
      showStroke={false}
      onShown={() => {}}
      {...props}
    />,
  );
  const pixels = image.readPixels() as Uint8Array;
  return Array.from({ length: 808 * 648 }, (_, i) => pixels.slice(i * 4, i * 4 + 4).join());
}

test.each(['T', '4'])('%s: accepted ink does not hide the arrow of stroke 2', async (id) => {
  const glyph = [...letters, ...digits].find((one) => one.id === id)!;
  const clean = await drawTrace(glyph, 1, false);
  const inked = await drawTrace(glyph, 1, true);
  expect(inked).toContain(INK);

  const arrow = clean.flatMap((colour, i) => (colour === ARROW ? [i] : []));
  expect(arrow.length).toBeGreaterThan(400);
  expect(arrow.filter((i) => inked[i] !== ARROW)).toEqual([]);

  // Blue on green is hard to see, so the arrow keeps a light edge where its dots cross the ink.
  const around = arrow.flatMap((i) => [i - 3, i + 3, i - 3 * 808, i + 3 * 808]);
  expect(around.filter((i) => inked[i] === INK)).toEqual([]);
});

test('the dot and the arrow can be shown in the last step too, but not while the card takes no ink', async () => {
  const three = digits.find(({ id }) => id === '3')!;
  const lesson = { step: 'alone', stroke: 0, misses: 0 } as const;
  const without = await drawTrace(three, 0, false, { lesson });
  const shown = await drawTrace(three, 0, false, { lesson, showWay: true });
  const waiting = await drawTrace(three, 0, false, { lesson, showWay: true, takesInk: false });
  for (const colour of [DOT, ARROW]) {
    expect(shown).toContain(colour);
    expect(without).not.toContain(colour);
    expect(waiting).not.toContain(colour);
  }
});

test('the dot and the arrow are where the child writes the letter', async () => {
  const t = letters.find(({ id }) => id === 'T')!;
  const lesson = { step: 'alone', stroke: 1, misses: 1 } as const;
  const place = { x: 30, y: 20, scale: 0.5 };
  // The middle of a colour, in units of the writing box.
  const middle = (pixels: string[], colour: string) => {
    const at = pixels.flatMap((one, i) => (one === colour ? [i] : []));
    const [xs, ys] = [at.map((i) => i % 808), at.map((i) => Math.floor(i / 808))];
    const mean = (all: number[], from: number) =>
      (all.reduce((sum, n) => sum + n, 0) / all.length - from) / 4.4;
    return { x: mean(xs, 184), y: mean(ys, 104) };
  };
  const dot = middle(await drawTrace(t, 1, false, { lesson, place }), DOT);
  expect(dot.x).toBeCloseTo(35, 0); // the bar of T begins at 10, 0
  expect(dot.y).toBeCloseTo(20, 0);
  const home = middle(await drawTrace(t, 1, false, { lesson, inWord: true }), ARROW);
  const arrow = middle(await drawTrace(t, 1, false, { lesson, inWord: true, place }), ARROW);
  expect(arrow.y - home.y).toBeCloseTo(20, 0);
  expect(arrow.x).toBeGreaterThan(35);
});
