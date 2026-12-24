import type { ReactElement } from 'react';
import type { SharedValue } from 'react-native-reanimated';

import { letters } from '../../content/letters';
import { digits } from '../../content/numbers';
import type { Glyph } from '../types';
import { arrowOn } from './guides';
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
const WIDE_PATH = [217, 236, 245, 255].join();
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

/** The trace step at one stroke, with every stroke before it accepted if inked. */
async function drawTrace(glyph: Glyph, stroke: number, inked: boolean) {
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

  // Blue on green is hard to see, so the arrowhead keeps a light edge on the ink.
  const { x, y, angle } = arrowOn(glyph.strokes[1].path);
  const [back, aside] = [-16 - 4 - 2, 16]; // the end of a wing, half its line, and into the edge
  const left = Math.round(184 + x * 4.4 + Math.cos(angle) * back - Math.sin(angle) * aside);
  const top = Math.round(104 + y * 4.4 + Math.sin(angle) * back + Math.cos(angle) * aside);
  expect(inked[top * 808 + left]).toBe(WIDE_PATH);
});
