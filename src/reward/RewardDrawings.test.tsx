import { Fragment, type ReactElement } from 'react';
import { Group } from '@shopify/react-native-skia';
import type { SharedValue } from 'react-native-reanimated';

import { letters } from '../../content/letters';
import { pathToPoints, resample } from '../strokes/path';
import { TOLERANCE } from '../lesson/scene';
import { boxOf } from '../strokes/free';
import { bringHome } from '../strokes/home';
import { inkAtLimits } from '../strokes/limits';
import type { Point } from '../types';
import type { Move } from './moves';
import { LETTER_WIDTH, type Part, PICTURE, pictures, SPILL } from './pictures';
import { HOME_MS, inkPath, pictureFit, placeOf, RewardPicture, Sparks } from './RewardDrawings';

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

// The letter of each picture as the owner approved it in issues #11, #53, #54, #78, #79 and #132, stroke
// by stroke in writing order, with the stroke of the writing box that has to land on it.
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
      'M22 0 V62 C22 88 34 100 50 100 C66 100 78 88 78 62 V0',
      'M102 124 V232 C102 277 136 298 182 298 C228 298 262 277 262 232 V124',
    ],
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
  Č: [
    [
      'M82 15 C74 5 64 0 54 0 C30 0 13 22 13 50 C13 78 30 100 54 100 C66 100 76 95 84 85',
      'M206 142 C196 130 184 124 170 124 C142 124 124 146 124 178 C124 210 142 232 170 232 C186 232 198 226 208 214',
    ],
    ['M40 -17 L54 -4 L68 -17', 'M144 66 L168 86 L192 66'],
  ],
  Ć: [
    [
      'M82 15 C74 5 64 0 54 0 C30 0 13 22 13 50 C13 78 30 100 54 100 C66 100 76 95 84 85',
      'M224 126 C213 114 200 108 184 108 C156 108 136 132 136 166 C136 200 156 224 184 224 C202 224 216 217 226 205',
    ],
    ['M64 -17 L52 -4', 'M204 52 L182 72'],
  ],
  Š: [
    [
      'M73 10 C67 3 59 0 51 0 C36 0 27 10 27 24 C27 38 38 44 51 50 C65 56 77 62 77 77 C77 91 66 100 50 100 C39 100 29 95 22 86',
      'M218 104 C208 94 196 90 182 90 C158 90 144 102 144 120 C144 138 162 144 182 150 C204 157 220 164 220 184 C220 204 204 216 180 216 C162 216 148 210 138 198',
    ],
    ['M37 -17 L51 -4 L65 -17', 'M158 32 L182 51 L206 32'],
  ],
  Ž: [
    ['M23 0 H78 L21 100 H79', 'M136 124 H224 L134 228 H228'],
    ['M37 -17 L51 -4 L65 -17', 'M156 60 L180 80 L204 60'],
  ],
  Đ: [
    ['M22 0 V100', 'M144 172 V286'],
    [
      'M22 0 H46 C74 0 90 20 90 50 C90 80 74 100 46 100 H22',
      'M144 172 H170 C210 172 232 194 232 229 C232 264 210 286 170 286 H144',
    ],
    ['M8 46 H46', 'M116 226 H180'],
  ],
  LJ: [
    ['M14 0 V100 H62', 'M112 46 V252 H172'],
    ['M86 0 V96 C86 109 78 115 64 115', 'M250 46 V228 C250 246 240 254 218 254'],
  ],
  NJ: [
    ['M-8 0 V100', 'M122 156 V236'],
    ['M-8 0 L52 100', 'M122 156 L180 236'],
    ['M52 0 V100', 'M180 156 V236'],
    ['M106 0 V96 C106 109 98 115 84 115', 'M236 156 V230 C236 242 228 248 212 248'],
  ],
  DŽ: [
    ['M-24 0 V100', 'M88 162 V248'],
    [
      'M-24 0 H0 C28 0 44 20 44 50 C44 80 28 100 0 100 H-24',
      'M88 162 H106 C136 162 152 180 152 205 C152 230 136 248 106 248 H88',
    ],
    ['M66 0 H121 L64 100 H122', 'M196 176 H264 L194 250 H266'],
    ['M80 -17 L94 -4 L108 -17', 'M210 114 L230 131 L250 114'],
  ],
};
const ids = Object.keys(pictures);
const ink = (id: string) => APPROVED[id].map(([stroke]) => pathToPoints(stroke));
const strokesOf = (id: string) => letters.find((letter) => letter.id === id)!.strokes;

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
const pictureOf = (id: string, lines: Point[][], ms: number, still = false) => (
  <RewardPicture
    picture={pictures[id]}
    strokes={strokesOf(id)}
    ink={lines}
    ms={time(ms)}
    still={still}
  />
);
const drawPicture = (id: string, ms: number, still = false, lines = ink(id)) =>
  draw(pictureOf(id, lines, ms, still));

const movesOf = (parts: Part[]): Move[] =>
  parts.flatMap((part) => {
    if ('move' in part) return [part.move, ...movesOf(part.parts)];
    return 'place' in part ? movesOf(part.parts) : [];
  });

beforeAll(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: false });
  const init = jest.requireActual('canvaskit-wasm/bin/full/canvaskit');
  Object.assign(globalThis, { CanvasKit: await init({}) });
  headless = jest.requireMock('@shopify/react-native-skia');
});

test('every letter has a picture', () => {
  expect([...ids].sort()).toEqual(letters.map(({ id }) => id).sort());
});

// How far a well written letter may be from the approved one, where the letter in content/letters.ts
// has other proportions. Without an entry here it is 3.
const FURTHER: Record<string, number> = { R: 5, P: 20, B: 4, Z: 4, G: 5, Š: 5, Đ: 11, NJ: 4 };

// Only the shape counts: the order and the number of strokes may change. But `ownPlace` goes by the
// number of the stroke, so for a letter that has it, a new order needs new numbers there too.
test.each(letters.filter(({ id }) => id in pictures))(
  '$id has the shape that its picture is made for',
  ({ id, strokes }) => {
    const points = (paths: string[]) => paths.flatMap((path) => resample(pathToPoints(path)));
    const { letter } = pictures[id];
    const drawn = points(
      strokes.map(({ path }, i) => inkPath(pathToPoints(path), placeOf(letter, i))),
    );
    const approved = points(APPROVED[id].map(([, inPicture]) => inPicture));
    const gap = (point: Point, others: Point[]) =>
      Math.min(...others.map(({ x, y }) => Math.hypot(x - point.x, y - point.y)));
    // Half the distance between two points of the longest stroke, and a little more.
    const limit = Math.max(FURTHER[id] ?? 0, 14);
    expect(Math.max(...drawn.map((point) => gap(point, approved)))).toBeLessThan(limit);
    expect(Math.max(...approved.map((point) => gap(point, drawn)))).toBeLessThan(limit);
  },
);

test.each(ids)('%s: a well written letter lies on the approved one', (id) => {
  for (const [i, [stroke, inPicture]] of APPROVED[id].entries()) {
    const place = placeOf(pictures[id].letter, i);
    const drawn = resample(pathToPoints(inkPath(pathToPoints(stroke), place)));
    const approved = resample(pathToPoints(inPicture));
    const gaps = drawn.map(({ x, y }, i) => Math.hypot(x - approved[i].x, y - approved[i].y));
    expect(Math.max(...gaps)).toBeLessThan(FURTHER[id] ?? 3);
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
  // The S does not reach the cloud, so the ink here is a box that goes through it.
  const line = [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 100 },
    { x: 0, y: 100 },
  ];
  const { at } = await drawPicture('S', 0, true, [line]);
  expect(at(200, 260)).toEqual(INK);
  expect(at(262, 260)).toEqual([255, 255, 255, 255]);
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
const CANVAS = {
  width: SPILL.left + 720 + SPILL.right,
  height: SPILL.top + 528 + SPILL.bottom,
};

/**
 * How much is painted on the outermost pixels of a canvas like the tablet's: 0 is nothing cut off.
 * All these inks are drawn over each other.
 */
async function paintedOnEdges(id: string, inks: Point[][][], ms: number) {
  const { at } = await draw(
    <Group transform={pictureFit(CANVAS)}>
      {inks.map((lines, i) => (
        <Fragment key={i}>{pictureOf(id, lines, ms)}</Fragment>
      ))}
    </Group>,
    CANVAS,
  );
  const across = (y: number) => Array.from({ length: CANVAS.width }, (_, x) => at(x, y)[3]);
  const down = (x: number) => Array.from({ length: CANVAS.height }, (_, y) => at(x, y)[3]);
  return {
    left: Math.max(...down(0)),
    right: Math.max(...down(CANVAS.width - 1)),
    top: Math.max(...across(0)),
    bottom: Math.max(...across(CANVAS.height - 1)),
  };
}
const NOTHING = { left: 0, right: 0, top: 0, bottom: 0 };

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
  ['Š', 2700, 150, 72], // the hat is lifted
  ['Ž', 1825, 150, 104], // the frog is in the air
  ['LJ', 1021, 90, 250], // swung to the left
  ['NJ', 440, 123, 140], // tilted to the right
])('%s: the ink moves with the part it is on', async (id, ms, x, y) => {
  expect((await drawPicture(id, 0)).at(x, y)).not.toEqual(INK);
  expect((await drawPicture(id, ms)).at(x, y)).toEqual(INK);
});

test('the light edge of the J is around the ink', async () => {
  const EDGE = [255, 241, 196, 255];
  const { at } = await drawPicture('J', 0, true);
  expect([172, 190, 208].map((x) => at(x, 160))).toEqual([EDGE, INK, EDGE]);
});

test('the sails of the B are inside the ink', async () => {
  const SAIL = [255, 241, 196, 255];
  const clean = await drawPicture('B', 0, true);
  expect([clean.at(180, 74), clean.at(200, 176)]).toEqual([SAIL, SAIL]);
  // At first the letter is alone.
  expect((await drawPicture('B', 0)).at(180, 74)).toEqual([0, 0, 0, 0]);
});

// On the card the mark is so close to its letter that the wide lines of a picture would meet.
test.each(['Č', 'Ć', 'Š', 'Ž', 'DŽ'])('%s: the mark is apart from the letter', (id) => {
  const lines = ink(id).map((line, i) =>
    resample(pathToPoints(inkPath(line, placeOf(pictures[id].letter, i)))),
  );
  const mark = lines[lines.length - 1];
  const letter = lines.slice(0, -1).flat();
  const gaps = mark.flatMap((a) => letter.map((b) => Math.hypot(a.x - b.x, a.y - b.y)));
  expect(Math.min(...gaps)).toBeGreaterThan(LETTER_WIDTH + 4);
});

test('the ćevapi hop one after the other', () => {
  const moves = [...new Set(movesOf(pictures.Ć.behind))];
  const inTheAir = (ms: number) =>
    moves.flatMap(({ at }, i) => (JSON.stringify(at(ms)) === JSON.stringify(at(0)) ? [] : [i]));
  expect([1225, 1675, 2125, 2575, 2750 + 225].map(inTheAir)).toEqual([[0], [1], [2], [3], []]);
});

test('the robot ducks into the pocket, and the pencil stays', async () => {
  const [HEAD, PENCIL] = [
    [195, 208, 216, 255],
    [255, 197, 51, 255],
  ];
  const up = await drawPicture('DŽ', 0, true);
  expect([up.at(112, 40), up.at(256, 60)]).toEqual([HEAD, PENCIL]);
  const down = await drawPicture('DŽ', 2500);
  expect([down.at(112, 40), down.at(256, 60)]).toEqual([[0, 0, 0, 0], PENCIL]);
});

test('the robot looks down at the letter, and its book stays still', async () => {
  const PUPIL = [18, 48, 74, 255];
  const [before, looking] = [await drawPicture('Đ', 1000), await drawPicture('Đ', 2350)];
  // Under the left pupil of a head that is 1.25 times as large.
  expect(before.at(155, 99)).not.toEqual(PUPIL);
  expect(looking.at(155, 99)).toEqual(PUPIL);
  for (const [x, y] of [
    [180, 160],
    [72, 220],
    [60, 146],
  ]) {
    expect(looking.at(x, y)).toEqual(before.at(x, y));
  }
});

test('the nose of the dog tilts with its head', async () => {
  const NOSE = [18, 48, 74, 255];
  expect((await drawPicture('P', 0, true)).at(208, 242)).not.toEqual(NOSE);
  expect((await drawPicture('P', 1100)).at(208, 242)).toEqual(NOSE);
});

test.each(ids)('%s stays inside its canvas while it moves', async (id) => {
  for (const ms of [1000, 1500, 2250, 2670, 3100]) {
    expect(await paintedOnEdges(id, [ink(id)], ms)).toEqual(NOTHING);
  }
});

test.each(ids)('%s: ink that strays as far as the checker allows is not cut off', async (id) => {
  const written = inkAtLimits(strokesOf(id), TOLERANCE);
  expect(written.length).toBeGreaterThanOrEqual(10);
  expect(await paintedOnEdges(id, written, 0)).toEqual(NOTHING);
  // On its way there only the edge of the screen may cut it, on the right and at the top.
  expect(await paintedOnEdges(id, written, -HOME_MS)).toMatchObject({ left: 0, bottom: 0 });
});

test('a D and Ž drawn with fewer lines look the same, and the mark keeps its place', async () => {
  const [stem, bowl, z, mark] = ink('DŽ');
  const apart = await drawPicture('DŽ', 0);
  const [stemUp, inOneGo] = [[...stem].reverse(), [...stem].reverse().concat(bowl)];
  const others = [
    [stemUp, bowl, z, mark],
    [inOneGo, [], z, mark],
  ];
  for (const lines of others) {
    const { pixels } = await drawPicture('DŽ', 0, false, lines);
    const other = pixels.filter((value, i) => Math.abs(value - apart.pixels[i]) > 60).length;
    expect(other).toBeLessThan(apart.pixels.length / 5000); // only the round ends of the lines
  }
});

test('no move takes ink off the canvas, however it was written', () => {
  const [{ translateX }, { translateY }, { scale }] = pictureFit(CANVAS) as [
    { translateX: number },
    { translateY: number },
    { scale: number },
  ];
  for (const id of ids) {
    const { letter } = pictures[id];
    const half = Math.max(LETTER_WIDTH, letter.edge?.width ?? 0) / 2;
    const points = inkAtLimits(strokesOf(id), TOLERANCE).flatMap((lines) =>
      bringHome(lines, strokesOf(id)).flatMap((line, i) => {
        const { x, y, width, height } = placeOf(letter, i);
        return line.map((at) => ({ x: x + (at.x * width) / 100, y: y + (at.y * height) / 100 }));
      }),
    );
    const { left, right, top, bottom } = boxOf(points);
    const corners = [left - half, right + half].flatMap((x) =>
      [top - half, bottom + half].map((y) => ({ x, y })),
    );
    for (let ms = 0; ms < 12_000; ms += 20) {
      for (const corner of corners) {
        const { x, y } = letter.move ? movedPoint(corner, letter.move, ms) : corner;
        const [across, down] = [translateX + x * scale, translateY + y * scale];
        if (across < 0 || across > CANVAS.width || down < 0 || down > CANVAS.height) {
          throw new Error(`${id}: ${x}, ${y} at ${ms} ms`);
        }
      }
    }
  }
});

/** Where a point of the picture is while its part moves. */
function movedPoint(point: Point, { origin = { x: 0, y: 0 }, at }: Move, ms: number): Point {
  let [x, y] = [point.x - origin.x, point.y - origin.y];
  for (const step of [...at(ms).transform].reverse()) {
    const [[kind, by]] = Object.entries(step) as [string, number][];
    if (kind === 'translateX') x += by;
    else if (kind === 'translateY') y += by;
    else if (kind === 'scaleY') y *= by;
    else if (kind === 'scale') [x, y] = [x * by, y * by];
    else if (kind === 'rotate') {
      [x, y] = [x * Math.cos(by) - y * Math.sin(by), x * Math.sin(by) + y * Math.cos(by)];
    } else throw new Error(`No rule for ${kind}`);
  }
  return { x: x + origin.x, y: y + origin.y };
}

describe('the way of the ink to its place', () => {
  const written = (id: string, by: (at: Point) => Point) => ink(id).map((line) => line.map(by));
  const different = (a: Uint8Array, b: Uint8Array) =>
    a.filter((value, i) => Math.abs(value - b[i]) > 60).length;

  test.each<[string, string, (at: Point) => Point]>([
    ['A', '40 units to the right', ({ x, y }) => ({ x: x + 40, y })],
    ['A', 'at 60 % in a corner', ({ x, y }) => ({ x: x * 0.6 - 40, y: y * 0.6 - 25 })],
    ['O', 'at 130 %', ({ x, y }) => ({ x: x * 1.3 - 15, y: y * 1.3 - 15 })],
  ])('an %s %s ends up on its picture', async (id, _, by) => {
    const lines = written(id, by);
    for (const [ms, still] of [
      [0, false],
      [2000, false],
      [0, true], // reduced motion: in place at once
    ] as const) {
      const clean = await drawPicture(id, ms, still);
      const { pixels } = await drawPicture(id, ms, still, lines);
      expect(different(pixels, clean.pixels)).toBeLessThan(20);
    }
    const start = await drawPicture(id, -HOME_MS, false, lines);
    expect(different(start.pixels, (await drawPicture(id, 0)).pixels)).toBeGreaterThan(5000);
  });

  const waysOfU = letters.find(({ id }) => id === 'U')!.otherWays!;
  test.each(waysOfU.map((way, i) => [i, way] as const))(
    'way %i to write a U ends up on its picture too, and is not cut off',
    async (_, way) => {
      const lines = way.map(({ path }) => pathToPoints(path));
      const aside = lines.map((line) => line.map(({ x, y }) => ({ x: x * 0.7 + 60, y: y * 0.7 })));
      const clean = await drawPicture('U', 0, false, lines);
      const { pixels } = await drawPicture('U', 0, false, aside);
      expect(different(pixels, clean.pixels)).toBeLessThan(20);
      const written = inkAtLimits(way, TOLERANCE);
      expect(await paintedOnEdges('U', written, 0)).toEqual(NOTHING);
      expect(await paintedOnEdges('U', written, -HOME_MS)).toMatchObject({ left: 0, bottom: 0 });
    },
  );

  test('it starts where the letter was written, alone, with its line as thick as always', async () => {
    const small = written('I', ({ x, y }) => ({ x: x * 0.6 + 40, y: y * 0.6 + 40 }));
    const { at } = await drawPicture('I', -HOME_MS, false, small);
    // The I is at x = 70 now, which is 210 in the picture, from 94 to 184. Its line is 28 wide.
    expect([197, 210, 223].map((x) => at(x, 140))).toEqual([INK, INK, INK]);
    expect([194, 226].map((x) => at(x, 140)[3])).toEqual([0, 0]);
    expect([75, 203].map((y) => at(210, y)[3])).toEqual([0, 0]);
    expect(at(180, 250)[3]).toBe(0); // no igloo yet
  });

  test('a letter at the normal place does not move', async () => {
    const [start, end] = [await drawPicture('A', -HOME_MS), await drawPicture('A', 0)];
    expect(different(start.pixels, end.pixels)).toBeLessThan(20);
  });

  test.each(ids)('%s: its part of the picture stays still meanwhile', async (id) => {
    const [start, end] = [await drawPicture(id, -HOME_MS / 2), await drawPicture(id, 0)];
    expect(different(start.pixels, end.pixels)).toBeLessThan(400);
  });
});

test('the picture itself fills the space without the spill', () => {
  expect(pictureFit(CANVAS)).toEqual([
    { translateX: SPILL.left + 72 },
    { translateY: SPILL.top },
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
