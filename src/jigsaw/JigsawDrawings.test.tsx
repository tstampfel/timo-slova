import type { ReactElement } from 'react';
import type { SharedValue } from 'react-native-reanimated';

import { letters } from '../../content/letters';
import { type Cut, cutPicture, SIZES } from '../engine/jigsaw';
import { LetterPicture, LivingDrawing, PieceDrawing, PlacesDrawing } from './JigsawDrawings';
import { JigsawCardDrawing } from './JigsawPicture';

// Draws with Skia's web build, as in src/reward/RewardDrawings.test.tsx.
jest.mock('@shopify/react-native-skia', () =>
  jest.requireActual('@shopify/react-native-skia/lib/commonjs/headless'),
);
jest.mock('@shopify/react-native-skia/lib/commonjs/sksg/Container', () =>
  jest.requireActual('@shopify/react-native-skia/lib/commonjs/sksg/Container.js'),
);
jest.mock('react-native-reanimated', () => {
  const shared = (value: unknown) => ({ value, get: () => value, _isReanimatedSharedValue: true });
  return {
    __esModule: true,
    default: {},
    useSharedValue: shared,
    useDerivedValue: (read: () => unknown) => shared(read()),
  };
});

type Headless = typeof import('@shopify/react-native-skia/lib/typescript/src/headless');
let headless: Headless;
const PICTURE = { width: 360, height: 330 };
const SPILL = 48; // as in Puzzle.tsx

async function draw(drawing: ReactElement, { width, height } = PICTURE) {
  const image = await headless.drawOffscreen(headless.makeOffscreenSurface(width, height), drawing);
  return image.readPixels() as Uint8Array;
}
const value = (now: number) =>
  ({
    value: now,
    get: () => now,
    _isReanimatedSharedValue: true,
  }) as unknown as SharedValue<number>;

beforeAll(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: false });
  const init = jest.requireActual('canvaskit-wasm/bin/full/canvaskit');
  Object.assign(globalThis, { CanvasKit: await init({}) });
  headless = jest.requireMock('@shopify/react-native-skia');
});

const SMOOTHING = 40; // a clip smooths the edges of the shapes a little differently

/** Pixels that look different and are not on a line between two pieces. */
function different(a: Uint8Array, b: Uint8Array, lines: Uint8Array): number {
  let count = 0;
  for (let i = 0; i < a.length; i += 4) {
    if (lines[i + 3] > 0) continue;
    if ([0, 1, 2, 3].some((k) => Math.abs(a[i + k] - b[i + k]) > SMOOTHING)) count++;
  }
  return count;
}

const linesOf = (cut: Cut) => {
  const { Path } = headless;
  return draw(
    <>
      {cutPicture(cut).map(({ path }) => (
        <Path
          key={path}
          path={path}
          style="stroke"
          strokeWidth={7}
          strokeJoin="round"
          color="#000"
        />
      ))}
    </>,
  );
};

test.each(SIZES)(
  'cut into $rows rows of $cols, the pieces show the whole picture of all 30 letters',
  async (cut) => {
    const { Path } = headless;
    const lines = await linesOf(cut);
    expect(letters).toHaveLength(30);
    for (const letter of letters) {
      const whole = await draw(
        <>
          <Path path="M0 0H360V330H0Z" color="#FFFDF5" />
          <LetterPicture letter={letter} ms={value(0)} />
        </>,
      );
      const pieces = await draw(
        <>
          {cutPicture(cut).map((piece) => (
            <PieceDrawing key={piece.path} piece={piece} letter={letter} lifted={value(0)} />
          ))}
        </>,
      );
      const wrong = different(pieces, whole, lines);
      // Edges that are smoothed differently. A missing piece is more than 10 000.
      if (wrong > 300) throw new Error(`${letter.id}: ${wrong} pixels are not as in the picture`);
    }
  },
  60_000,
);

test('the letter glows on every finished picture, and nothing of the lines is left', async () => {
  for (const letter of letters) {
    const [plain, glowing] = [
      await draw(<LetterPicture letter={letter} ms={value(0)} />),
      await draw(<LivingDrawing letter={letter} ms={value(0)} />),
    ];
    const none = new Uint8Array(plain.length);
    expect(different(plain, glowing, none)).toBeGreaterThan(1500);
    expect(glowing.slice(0, 4)).toEqual(new Uint8Array([255, 253, 245, 255])); // the corner
  }
}, 60_000);

test.each(SIZES)('$rows rows of $cols: every line between two places is dashed', async (cut) => {
  const pixels = await draw(<PlacesDrawing pieces={cutPicture(cut)} />);
  const drawn = (x: number, y: number) =>
    pixels[(Math.round(y) * 360 + Math.round(x)) * 4 + 3] > 99;
  // Along each seam, up to the knob.
  const [width, height] = [360 / cut.cols, 330 / cut.rows];
  for (let row = 0; row < cut.rows; row++) {
    for (let col = 0; col < cut.cols; col++) {
      const length = Array.from({ length: 30 }, (_, i) => i + 3);
      const right = length.filter((y) => drawn((col + 1) * width, row * height + y));
      const below = length.filter((x) => drawn(col * width + x, (row + 1) * height));
      for (const [seam, isInner] of [
        [right, col < cut.cols - 1],
        [below, row < cut.rows - 1],
      ] as const) {
        if (!isInner) continue;
        expect(seam.length).toBeGreaterThan(5);
        expect(seam.length).toBeLessThan(25);
      }
    }
  }
});

test('the picture on the card is complete in its canvas', async () => {
  const [width, height] = [220, 176];
  const pixels = await draw(<JigsawCardDrawing />, { width, height });
  const alpha = (x: number, y: number) => pixels[(y * width + x) * 4 + 3];
  for (let x = 0; x < width; x++) expect([alpha(x, 0), alpha(x, height - 1)]).toEqual([0, 0]);
  for (let y = 0; y < height; y++) expect([alpha(0, y), alpha(width - 1, y)]).toEqual([0, 0]);
  expect(alpha(100, 90)).toBe(255);
});

test('the living picture never reaches the edge of its canvas', async () => {
  const { Group } = headless;
  const [width, height] = [PICTURE.width + 2 * SPILL, PICTURE.height + 2 * SPILL];
  for (const letter of letters) {
    for (const ms of [300, 700, 1100, 1700, 2600, 4000]) {
      const pixels = await draw(
        <Group transform={[{ translateX: SPILL }, { translateY: SPILL }]}>
          <LivingDrawing letter={letter} ms={value(ms)} />
        </Group>,
        { width, height },
      );
      const drawn = (x: number, y: number) => pixels[(y * width + x) * 4 + 3] > 0;
      let atEdge = 0;
      for (let x = 0; x < width; x++) atEdge += +drawn(x, 0) + +drawn(x, height - 1);
      for (let y = 0; y < height; y++) atEdge += +drawn(0, y) + +drawn(width - 1, y);
      expect([letter.id, ms, atEdge]).toEqual([letter.id, ms, 0]);
    }
  }
}, 60_000);
