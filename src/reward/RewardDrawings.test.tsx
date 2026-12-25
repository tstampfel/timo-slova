import type { ReactElement } from 'react';
import { Group } from '@shopify/react-native-skia';
import type { SharedValue } from 'react-native-reanimated';

import { letters } from '../../content/letters';
import { pathToPoints, resample } from '../strokes/path';
import { checkStroke } from '../strokes/checkStroke';
import { TOLERANCE } from '../lesson/scene';
import type { Point } from '../types';
import type { Move } from './moves';
import { LETTER_WIDTH, type Part, PICTURE, pictures } from './pictures';
import { inkPath, pictureFit, RewardPicture, Sparks, SPILL } from './RewardDrawings';

// Draws the real pictures with Skia's web build, as in src/timo/timo.test.tsx.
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

const INK = [31, 138, 109, 255];

// The letter of each picture as the owner approved it in issues #11, #53, #54 and #78, stroke by stroke
// in writing order, with the stroke of the writing box that has to land on it.
const APPROVED: Record<string, [stroke: string, inPicture: string][]> = {
  I: [['M50 0 V100', 'M180 34 V184']],
  T: [
    ['M50 0 V100', 'M180 196 V312'],
    ['M10 0 H90', 'M72 196 H288'],
  ],
  O: [
    [
      'M78.3 14.6 C62.7 -4.9 37.3 -4.9 21.7 14.6 C6.1 34.1 6.1 65.9 21.7 85.4 C37.3 104.9 62.7 104.9 78.3 85.4 C93.9 65.9 93.9 34.1 78.3 14.6',
      'M256.4 96.9 A108 126 0 1 0 256.4 275.1 A108 126 0 0 0 256.4 96.9',
    ],
  ],
  A: [
    ['M50 0 L13 100', 'M180 34 L64 312'],
    ['M50 0 L87 100', 'M180 34 L296 312'],
    ['M28 60 H72', 'M111 200 H249'],
  ],
  M: [
    ['M20 0 L4 100', 'M117 48 L83 250'],
    ['M20 0 L50 100', 'M117 48 L180 250'],
    ['M80 0 L50 100', 'M243 48 L180 250'],
    ['M80 0 L96 100', 'M243 48 L277 250'],
  ],
  E: [
    ['M28 0 V100', 'M136 62 V204'],
    ['M28 0 H72', 'M136 62 H206'],
    ['M28 46 H68', 'M136 128 H198'],
    ['M28 100 H76', 'M136 204 H212'],
  ],
  U: [
    [
      'M22 0 V66 C22 88 32 100 48 100 C63 100 74 92 78 78',
      'M102 124 V214 C102 270 130 298 176 298 C218 298 248 276 262 236',
    ],
    ['M78 0 V100', 'M262 124 V298'],
  ],
  S: [
    [
      'M73 10 C67 3 59 0 51 0 C36 0 27 10 27 24 C27 38 38 44 51 50 C65 56 77 62 77 77 C77 91 66 100 50 100 C39 100 29 95 22 86',
      'M222 98 C210 86 196 80 180 80 C152 80 136 98 136 122 C136 146 156 156 180 165 C206 175 228 186 228 210 C228 236 208 252 178 252 C158 252 140 244 128 228',
    ],
  ],
  L: [['M28 0 V100 H76', 'M92 34 V312 H296']],
  N: [
    ['M20 0 V100', 'M148 94 V214'],
    ['M20 0 L80 100', 'M148 94 L212 214'],
    ['M80 0 V100', 'M212 94 V214'],
  ],
  V: [
    ['M18 0 L50 100', 'M112 136 L180 260'],
    ['M82 0 L50 100', 'M248 136 L180 260'],
  ],
  K: [
    ['M24 0 V100', 'M102 170 V290'],
    ['M74 0 L24 50', 'M172 170 L102 230'],
    ['M37 37 L83 100', 'M122 213 L180 290'],
  ],
  J: [['M62 0 V96 C62 109 54 115 40 115', 'M190 34 V224 C190 252 174 266 144 266']],
  R: [
    ['M26 0 V100', 'M146 112 V244'],
    [
      'M26 0 H46 C62 0 72 9 72 24 C72 39 62 48 46 48 H26',
      'M146 112 H172 C198 112 212 124 212 144 C212 164 198 176 172 176 H146',
    ],
    ['M46 48 L82 100', 'M176 176 L216 244'],
  ],
  P: [
    ['M26 0 V100', 'M180 80 V230'],
    [
      'M26 0 H46 C62 0 72 9 72 24 C72 39 62 48 46 48 H26',
      'M180 80 H208 C242 80 262 100 262 130 C262 160 242 180 208 180 H180',
    ],
  ],
  D: [
    ['M22 0 V100', 'M134 56 V194'],
    [
      'M22 0 H46 C74 0 90 20 90 50 C90 80 74 100 46 100 H22',
      'M134 56 H166 C210 56 236 82 236 125 C236 168 210 194 166 194 H134',
    ],
  ],
  B: [
    ['M24 0 V100', 'M132 26 V226'],
    [
      'M24 0 H44 C60 0 70 9 70 22 C70 36 60 45 44 45 H24',
      'M132 26 H176 C218 26 236 48 236 74 C236 102 218 122 176 122 H132',
    ],
    [
      'M24 45 H46 C64 45 76 55 76 72 C76 89 64 100 46 100 H24',
      'M132 122 H182 C230 122 252 146 252 176 C252 206 230 226 182 226 H132',
    ],
  ],
  Z: [['M23 0 H78 L21 100 H79', 'M136 80 H224 L136 180 H226']],
  G: [
    [
      'M82 14 C74 5 64 0 53 0 C29 0 13 22 13 50 C13 78 29 100 53 100 C66 100 76 95 84 86 V46 H58',
      'M218 196 C208 186 196 180 180 180 C150 180 132 204 132 238 C132 272 150 296 180 296 C198 296 210 290 220 280 V238 H190',
    ],
  ],
  C: [
    [
      'M82 15 C74 5 64 0 54 0 C30 0 13 22 13 50 C13 78 30 100 54 100 C66 100 76 95 84 85',
      'M224 88 C212 76 198 70 182 70 C150 70 128 94 128 128 C128 162 150 186 182 186 C200 186 214 180 226 168',
    ],
  ],
  H: [
    ['M20 0 V100', 'M142 156 V308'],
    ['M80 0 V100', 'M218 156 V308'],
    ['M20 46 H80', 'M142 226 H218'],
  ],
  F: [
    ['M28 0 V100', 'M152 168 V290'],
    ['M28 0 H74', 'M152 168 H214'],
    ['M28 46 H70', 'M152 226 H206'],
  ],
};
const ids = Object.keys(pictures);
const ink = (id: string) => APPROVED[id].map(([stroke]) => pathToPoints(stroke));

let headless: Headless;

const time = (ms: number) => ({ value: ms, get: () => ms }) as SharedValue<number>;

async function draw(drawing: ReactElement, { width, height } = PICTURE) {
  const image = await headless.drawOffscreen(headless.makeOffscreenSurface(width, height), drawing);
  const pixels = image.readPixels() as Uint8Array;
  const at = (x: number, y: number) => {
    const start = (Math.round(y) * width + Math.round(x)) * 4;
    return [...pixels.slice(start, start + 4)];
  };
  return { pixels, at };
}
const drawPicture = (id: string, ms: number, still = false) =>
  draw(<RewardPicture picture={pictures[id]} ink={ink(id)} ms={time(ms)} still={still} />);

const movesOf = (parts: Part[]): Move[] =>
  parts.flatMap((part) => ('move' in part ? [part.move, ...movesOf(part.parts)] : []));

beforeAll(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: false });
  const init = jest.requireActual('canvaskit-wasm/bin/full/canvaskit');
  Object.assign(globalThis, { CanvasKit: await init({}) });
  headless = jest.requireMock('@shopify/react-native-skia');
});

test('the letters of worlds 1 to 5 have a picture', () => {
  expect(ids).toEqual([...'ITOAM', ...'EUSL', ...'NVKJ', ...'RPDB', ...'ZGCHF']);
});

// How far a well written letter may be from the approved one, where the letter in content/letters.ts
// has other proportions. Without an entry here it is 3.
const FURTHER: Record<string, number> = { R: 5, P: 20, B: 4, Z: 4, G: 5 };

// Only the shape counts: the order and the number of strokes may change.
test.each(letters.filter(({ id }) => id in pictures))(
  '$id has the shape that its picture is made for',
  ({ id, strokes }) => {
    const points = (paths: string[]) => paths.flatMap((path) => resample(pathToPoints(path)));
    const { letter } = pictures[id];
    const drawn = points(strokes.map(({ path }) => inkPath(pathToPoints(path), letter)));
    const approved = points(APPROVED[id].map(([, inPicture]) => inPicture));
    const gap = (point: Point, others: Point[]) =>
      Math.min(...others.map(({ x, y }) => Math.hypot(x - point.x, y - point.y)));
    // Half the distance between two points of the longest stroke, and a little more.
    const limit = Math.max(FURTHER[id] ?? 0, 14);
    expect(Math.max(...drawn.map((point) => gap(point, approved)))).toBeLessThan(limit);
    expect(Math.max(...approved.map((point) => gap(point, drawn)))).toBeLessThan(limit);
  },
);

test.each(ids.filter((id) => id !== 'U'))(
  '%s: a well written letter lies on the approved one',
  (id) => {
    for (const [stroke, inPicture] of APPROVED[id]) {
      const drawn = resample(pathToPoints(inkPath(pathToPoints(stroke), pictures[id].letter)));
      const approved = resample(pathToPoints(inPicture));
      const gaps = drawn.map(({ x, y }, i) => Math.hypot(x - approved[i].x, y - approved[i].y));
      expect(Math.max(...gaps)).toBeLessThan(FURTHER[id] ?? 3);
    }
  },
);

// The approved picture bends the U a little earlier than the letter in content/letters.ts does.
test('U: a well written letter lies close to the approved one', () => {
  const approved = APPROVED.U.flatMap(([, inPicture]) => resample(pathToPoints(inPicture)));
  for (const [stroke] of APPROVED.U) {
    for (const { x, y } of resample(
      pathToPoints(inkPath(pathToPoints(stroke), pictures.U.letter)),
    )) {
      const gap = Math.min(...approved.map((point) => Math.hypot(x - point.x, y - point.y)));
      expect(gap).toBeLessThan(LETTER_WIDTH / 2);
    }
  }
});

// The approved P has a lower bowl than the letter in content/letters.ts.
test('P: the bowl goes around the eye and the stem ends under the nose', () => {
  const [stem, bowl] = APPROVED.P.map(([stroke]) =>
    pathToPoints(inkPath(pathToPoints(stroke), pictures.P.letter)),
  );
  const ys = bowl.map(({ y }) => y);
  const half = LETTER_WIDTH / 2;
  expect(Math.min(...ys) + half).toBeLessThan(109); // the top of the eye
  expect(Math.max(...ys) - half).toBeGreaterThan(151); // and the bottom
  const end = stem[stem.length - 1].y;
  expect(end).toBeGreaterThan(225); // the top of the nose
  expect(end + half).toBeLessThanOrEqual(263); // and the bottom
});

test('gentle turns of the ink are rounded and corners stay sharp', () => {
  const place = { x: 0, y: 0, width: 100, height: 100 };
  const path = (...points: [number, number][]) =>
    inkPath(
      points.map(([x, y]) => ({ x, y })),
      place,
    );
  expect(path([0, 0], [20, 0], [40, 10])).toBe(
    'M0.00 0.00 L10.00 0.00 Q20.00 0.00 30.00 5.00 L40.00 10.00',
  );
  expect(path([0, 0], [0, 80], [50, 80])).toBe('M0.00 0.00 L0.00 80.00 L50.00 80.00');
});

test.each(ids)('%s: the letter is alone at first, then the picture is around it', async (id) => {
  const { x, y } = pathToPoints(APPROVED[id][0][1])[0];
  const start = await drawPicture(id, 0);
  const end = await drawPicture(id, 2000);
  expect(start.at(x, y + 5)).toEqual(INK);
  expect(end.at(x, y + 5)).toEqual(INK);
  const painted = (pixels: Uint8Array) => pixels.filter((value, i) => i % 4 === 3 && value).length;
  expect(painted(end.pixels)).toBeGreaterThan(painted(start.pixels) * 1.3);
});

test('the nose of the cat and the cloud at the sun are over the letter', async () => {
  expect((await drawPicture('M', 0, true)).at(180, 246)).toEqual([229, 83, 61, 255]);
  // The S does not reach the cloud, so the ink here goes through it.
  const line = [
    { x: 0, y: 113 },
    { x: 150, y: 113 },
  ];
  const picture = <RewardPicture picture={pictures.S} ink={[line]} ms={time(0)} still />;
  expect((await draw(picture)).at(270, 275)).toEqual([255, 255, 255, 255]);
});

test.each(ids)('%s moves, and starts as it is drawn', (id) => {
  const { letter, behind, inFront = [] } = pictures[id];
  const moves = movesOf([...behind, ...inFront]);
  if (letter.move) expect(moves).toContain(letter.move); // it moves with a part of the picture
  expect(moves.length).toBeGreaterThan(0);
  for (const { at } of moves) {
    const rest = at(0);
    expect(rest.opacity ?? 1).toBe(1);
    for (const step of rest.transform) {
      const [[kind, amount]] = Object.entries(step);
      expect(amount).toBeCloseTo(kind.startsWith('scale') ? 1 : 0);
    }
    const seen = new Set(Array.from({ length: 60 }, (_, i) => JSON.stringify(at(i * 50))));
    expect(seen.size).toBeGreaterThan(3);
  }
});

// The canvas on the tablet: the space for the picture at 1280 x 800, and what is around it.
const CANVAS = { width: 720 + 2 * SPILL, height: 528 + 2 * SPILL };

/** How much is painted on the outermost pixels of a canvas like the tablet's: 0 is nothing cut off. */
async function paintedOnEdge(id: string, lines: Point[][], ms: number) {
  const { at } = await draw(
    <Group transform={pictureFit(CANVAS)}>
      <RewardPicture picture={pictures[id]} ink={lines} ms={time(ms)} still={false} />
    </Group>,
    CANVAS,
  );
  const edge: number[] = [];
  for (let x = 0; x < CANVAS.width; x++) edge.push(at(x, 0)[3], at(x, CANVAS.height - 1)[3]);
  for (let y = 0; y < CANVAS.height; y++) edge.push(at(0, y)[3], at(CANVAS.width - 1, y)[3]);
  return Math.max(...edge);
}

// A point just outside the letter, which the ink covers when its part has moved the furthest.
test.each([
  ['U', 267, 278, 126], // tilted to the right
  ['N', 1374, 148, 232], // stretched down
  ['V', 597, 264, 137], // tilted to the right
  ['J', 817, 124, 264], // swung to the left
  ['R', 1257, 150, 91], // lifted
  ['P', 1100, 198, 109], // tilted to the right, like the next ones
  ['D', 1257, 150, 72],
  ['B', 1021, 149, 47],
  ['Z', 1100, 241, 79],
  ['C', 1257, 240, 85],
])('%s: the ink moves with the part it is on', async (id, ms, x, y) => {
  expect((await drawPicture(id, 0)).at(x, y)).not.toEqual(INK);
  expect((await drawPicture(id, ms)).at(x, y)).toEqual(INK);
});

test('the light edge of the J is around the ink, wherever it was written', async () => {
  const EDGE = [255, 241, 196, 255];
  const APPLE = [240, 112, 90, 255];
  const drawJ = (left: number) => {
    const lines = ink('J').map((line) => line.map(({ x, y }) => ({ x: x - left, y })));
    return draw(<RewardPicture picture={pictures.J} ink={lines} ms={time(0)} still />);
  };
  const clean = await drawJ(0);
  expect([clean.at(172, 160), clean.at(190, 160), clean.at(208, 160)]).toEqual([EDGE, INK, EDGE]);
  // 15 units to the left are 31 in the picture.
  const strayed = await drawJ(15);
  expect([141, 159, 177].map((x) => strayed.at(x, 160))).toEqual([EDGE, INK, EDGE]);
  expect(strayed.at(208, 160)).toEqual(APPLE);
});

test('the sails of the B are inside the ink, wherever it was written', async () => {
  const SAIL = [255, 241, 196, 255];
  const drawB = (left: number, ms = 0, still = true) => {
    const lines = ink('B').map((line) => line.map(({ x, y }) => ({ x: x - left, y })));
    return draw(<RewardPicture picture={pictures.B} ink={lines} ms={time(ms)} still={still} />);
  };
  const clean = await drawB(0);
  expect([clean.at(180, 74), clean.at(200, 176)]).toEqual([SAIL, SAIL]);
  // 15 units to the left are 34 in the picture. Nothing stays where the approved sails are.
  const strayed = await drawB(15);
  expect([strayed.at(146, 74), strayed.at(166, 176)]).toEqual([SAIL, SAIL]);
  expect(strayed.at(240, 176)).toEqual([0, 0, 0, 0]);
  // At first the letter is alone.
  expect((await drawB(0, 0, false)).at(180, 74)).toEqual([0, 0, 0, 0]);
});

test('the nose of the dog tilts with its head', async () => {
  const NOSE = [18, 48, 74, 255];
  expect((await drawPicture('P', 0, true)).at(208, 242)).not.toEqual(NOSE);
  expect((await drawPicture('P', 1100)).at(208, 242)).toEqual(NOSE);
});

test.each(ids)('%s stays inside its canvas while it moves', async (id) => {
  for (const ms of [1000, 1500, 2250, 2670, 3100]) {
    expect(await paintedOnEdge(id, ink(id), ms)).toBe(0);
  }
});

test.each(ids)('%s: ink that strays as far as the checker allows is not cut off', async (id) => {
  const far = TOLERANCE - 0.1; // exactly on the limit, rounding decides
  for (const [dx, dy] of [
    [0, far],
    [0, -far],
    [far, 0],
    [-far, 0],
  ]) {
    const strayed = ink(id).map((line) => line.map(({ x, y }) => ({ x: x + dx, y: y + dy })));
    strayed.forEach((line, i) => {
      expect(checkStroke(line, { path: APPROVED[id][i][0] }, TOLERANCE)).toEqual({ ok: true });
    });
    expect(await paintedOnEdge(id, strayed, 0)).toBe(0);
  }
});

test('the picture itself fills the space without the spill', () => {
  expect(pictureFit(CANVAS)).toEqual([
    { translateX: SPILL + 72 },
    { translateY: SPILL },
    { scale: 1.6 },
  ]);
});

test('the sparks fly out and are gone after a moment, but stay without motion', async () => {
  const middle = { x: 400, y: 400 };
  const visible = async (ms: number, still = false) => {
    const sparks = <Sparks from={middle} ms={time(ms)} still={still} />;
    return (await draw(sparks, { width: 800, height: 800 })).pixels.some((value) => value > 0);
  };
  expect(await visible(300)).toBe(true);
  expect(await visible(2000)).toBe(false);
  expect(await visible(0, true)).toBe(true);
});
