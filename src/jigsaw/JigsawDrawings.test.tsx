import type { ReactElement } from 'react';
import type { SharedValue } from 'react-native-reanimated';

import { letters } from '../../content/letters';
import { type Cut, cutPicture, distanceTo, type Piece, SIZES } from '../engine/jigsaw';
import {
  LetterPicture,
  LivingDrawing,
  PieceDrawing,
  PlacesDrawing,
  StillPicture,
} from './JigsawDrawings';
import { JigsawCardDrawing } from './JigsawPicture';
import { Paper } from './Paper';
import { PiecesDrawing } from './PiecesDrawing';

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
/** As drawAsPicture of Skia, which needs the native side. */
async function record(drawing: ReactElement) {
  const { Skia } = headless.getSkiaExports();
  const { SkiaSGRoot } = jest.requireActual(
    '@shopify/react-native-skia/lib/commonjs/sksg/Reconciler',
  );
  const recorder = Skia.PictureRecorder();
  const canvas = recorder.beginRecording({ x: 0, y: 0, ...PICTURE });
  const root = new SkiaSGRoot(Skia);
  await root.render(drawing);
  root.drawOnCanvas(canvas);
  return recorder.finishRecordingAsPicture();
}
const value = <T = number,>(now: T) =>
  ({
    value: now,
    get: () => now,
    _isReanimatedSharedValue: true,
  }) as unknown as SharedValue<T>;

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
    const lines = await linesOf(cut);
    expect(letters).toHaveLength(30);
    for (const letter of letters) {
      const whole = await draw(
        <>
          <Paper />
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

test('with the recorded picture all pieces of the 30 letters look the same as without it', async () => {
  const pieces = cutPicture(SIZES[2]);
  for (const letter of letters) {
    const picture = await record(<StillPicture letter={letter} />);
    const [drawn, recorded] = [undefined, picture].map((one) =>
      draw(
        <>
          {pieces.map((piece) => (
            <PieceDrawing key={piece.path} {...{ piece, letter }} lifted={value(0)} picture={one} />
          ))}
        </>,
      ),
    );
    const none = new Uint8Array(4 * PICTURE.width * PICTURE.height);
    expect([letter.id, different(await drawn, await recorded, none)]).toEqual([letter.id, 0]);
  }
}, 60_000);

test.each([0, 4, 8])('piece %i is drawn above the others when it was touched last', async (top) => {
  const pieces = cutPicture(SIZES[2]);
  const letter = letters.find(({ id }) => id === 'DŽ')!;
  const at = { x: value(180), y: value(165), scale: value(1), tilt: value(0), lifted: value(0) };
  const all = (
    <PiecesDrawing
      {...{ pieces, letter }}
      motions={pieces.map(() => at)} // all in one place
      top={value<number | null>(top)}
    />
  );
  const alone = (
    <PiecesDrawing
      pieces={[pieces[top]]}
      letter={letter}
      motions={[at]}
      top={value<number | null>(0)}
    />
  );
  const [together, single] = [await draw(all), await draw(alone)];
  // On its body nothing of another piece is seen.
  let wrong = 0;
  for (let y = 140; y < 190; y++) {
    for (let x = 150; x < 210; x++) {
      const i = (y * 360 + x) * 4;
      if ([0, 1, 2].some((k) => together[i + k] !== single[i + k])) wrong++;
    }
  }
  expect(wrong).toBe(0);
});

const INSIDE = 4; // without the line around a piece
const STEP = 2; // every second pixel is enough

/** How much of its body is not of its most common colour. */
function drawnIn(pixels: Uint8Array, { left, top, right, bottom }: Piece['body']): number {
  const colours = new Map<number, number>();
  let all = 0;
  for (let y = Math.ceil(top) + INSIDE; y < bottom - INSIDE; y += STEP) {
    for (let x = Math.ceil(left) + INSIDE; x < right - INSIDE; x += STEP, all++) {
      const at = (y * 360 + x) * 4;
      const colour = (pixels[at] << 16) | (pixels[at + 1] << 8) | pixels[at + 2];
      colours.set(colour, (colours.get(colour) ?? 0) + 1);
    }
  }
  return 1 - Math.max(...colours.values()) / all;
}

/** How much of two bodies looks different when one lies on the other. */
function unlike(pixels: Uint8Array, a: Piece['body'], b: Piece['body']): number {
  let [count, all] = [0, 0];
  for (let y = INSIDE; y < a.bottom - a.top - INSIDE; y += STEP) {
    for (let x = INSIDE; x < a.right - a.left - INSIDE; x += STEP, all++) {
      const one = (Math.round(a.top + y) * 360 + Math.round(a.left + x)) * 4;
      const other = (Math.round(b.top + y) * 360 + Math.round(b.left + x)) * 4;
      for (let k = 0; k < 3; k++) {
        if (Math.abs(pixels[one + k] - pixels[other + k]) <= 20) continue;
        count++;
        break;
      }
    }
  }
  return count / all;
}

test('no piece of the 30 pictures is empty, and no two pieces of a puzzle look the same', async () => {
  const poor: string[] = [];
  for (const letter of letters) {
    const pixels = await draw(
      <>
        <Paper />
        <LetterPicture letter={letter} ms={value(0)} />
      </>,
    );
    for (const cut of SIZES) {
      const bodies = cutPicture(cut).map(({ body }) => body);
      bodies.forEach((body, i) => {
        const name = `${letter.id} ${cut.rows}x${cut.cols} ${i}`;
        const share = drawnIn(pixels, body);
        if (share < 0.05) poor.push(`${name}: ${share.toFixed(3)} drawn`);
        for (let j = 0; j < i; j++) {
          const change = unlike(pixels, body, bodies[j]);
          if (change < 0.05) poor.push(`${name} and ${j}: ${change.toFixed(3)} different`);
        }
      });
    }
  }
  expect(poor).toEqual([]);
}, 60_000);

test.each(SIZES)('$rows rows of $cols: a touch knows the shape as it is drawn', async (cut) => {
  const { Path } = headless;
  for (const piece of cutPicture(cut)) {
    const pixels = await draw(<Path path={piece.path} color="#000" />);
    const wrong = [];
    for (let y = 0; y < 330; y += 3) {
      for (let x = 0; x < 360; x += 3) {
        const alpha = pixels[(y * 360 + x) * 4 + 3];
        const isOn = distanceTo(piece, { x: x + 0.5, y: y + 0.5 }) === 0;
        if (alpha === (isOn ? 0 : 255)) wrong.push([x, y]); // on its line both are right
      }
    }
    expect(wrong).toEqual([]);
  }
});

test('the paper fills the box of the picture, and nothing of it is outside', async () => {
  const { Group } = headless;
  const [width, height] = [PICTURE.width + 20, PICTURE.height + 20];
  const pixels = await draw(
    <Group transform={[{ translateX: 10 }, { translateY: 10 }]}>
      <Paper />
    </Group>,
    { width, height },
  );
  let wrong = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const isIn = x >= 10 && y >= 10 && x < width - 10 && y < height - 10;
      if (pixels[(y * width + x) * 4 + 3] !== (isIn ? 255 : 0)) wrong++;
    }
  }
  expect(wrong).toBe(0);
});

test('the letter glows on every finished picture, and nothing of the lines is left', async () => {
  for (const letter of letters) {
    const [plain, glowing] = [
      await draw(
        <>
          <Paper />
          <LetterPicture letter={letter} ms={value(0)} />
        </>,
      ),
      await draw(<LivingDrawing letter={letter} ms={value(0)} />),
    ];
    const corner = (await draw(<Paper />)).slice(0, 4);
    const none = new Uint8Array(plain.length);
    expect(different(plain, glowing, none)).toBeGreaterThan(1500);
    expect(glowing.slice(0, 4)).toEqual(corner); // no line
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
