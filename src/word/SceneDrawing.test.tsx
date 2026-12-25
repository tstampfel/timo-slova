import { Group } from '@shopify/react-native-skia';
import type { ReactElement } from 'react';
import type { SharedValue } from 'react-native-reanimated';

import { words } from '../../content/words';
import { SceneDrawing } from './SceneDrawing';
import { RIDE, rideAt, SCENE, scenes, SHOT } from './scenes';

// Draws the real scenes with Skia's web build, as in src/reward/RewardDrawings.test.tsx.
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

const RED = [229, 83, 61, 255];
const YELLOW = [255, 197, 51, 255];
const MINT = [127, 227, 208, 255];
const ids = [...words.map(({ id }) => id), 'private']; // the tests never have the private word

async function draw(id: string, ms: number, finished = true) {
  const { width, height } = SCENE;
  const time = { value: ms, get: () => ms } as SharedValue<number>;
  const drawing: ReactElement = <SceneDrawing word={id} finished={finished} ms={time} />;
  const image = await headless.drawOffscreen(headless.makeOffscreenSurface(width, height), drawing);
  const pixels = image.readPixels() as Uint8Array;
  const at = (x: number, y: number) => {
    const start = (Math.round(y) * width + Math.round(x)) * 4;
    return [...pixels.slice(start, start + 4)];
  };
  return { pixels, at };
}

beforeAll(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: false });
  const init = jest.requireActual('canvaskit-wasm/bin/full/canvaskit');
  Object.assign(globalThis, { CanvasKit: await init({}) });
  headless = jest.requireMock('@shopify/react-native-skia');
});

test('every word has a scene', () => {
  expect(Object.keys(scenes)).toEqual(ids);
});

// Points of the owner's drawings and their colours.
test.each<[string, string, [number, number], number[]]>([
  ['TATA', 'the big robot', [100, 170], [159, 184, 200, 255]],
  ['TATA', 'the small robot', [282, 201], [195, 208, 216, 255]],
  ['TATA', 'the red heart', [204, 62], RED],
  ['MAMA', 'the big robot', [320, 170], [242, 201, 184, 255]],
  ['MAMA', 'the small robot', [138, 201], [195, 208, 216, 255]],
  ['MAMA', 'the pink heart', [176, 30], [247, 168, 184, 255]],
  ['TIMO', 'the nose of the rocket', [370, 120], RED],
  ['TIMO', 'the flame', [50, 120], YELLOW],
  ['TIMO', 'the window', [226, 68], [191, 228, 242, 255]],
  ['AUTO', 'the door', [180, 160], RED],
  ['AUTO', 'the window', [180, 80], [191, 228, 242, 255]],
  ['AUTO', 'the road', [10, 235], [143, 166, 181, 255]],
  ['MAMUT', 'the body', [300, 100], [168, 112, 58, 255]],
  ['MAMUT', 'the hair on the head', [134, 20], [110, 69, 32, 255]],
  ['MAMUT', 'the end of the trunk', [70, 188], [168, 112, 58, 255]],
  ['MAMUT', 'the tusk', [118, 150], [255, 241, 196, 255]],
  ['SAT', 'the edge of the clock', [132, 116], RED],
  ['SAT', 'the long hand', [210, 90], [18, 48, 74, 255]],
  ['SAT', 'the left bell', [135, 38], YELLOW],
  ['LIST', 'the leaf', [90, 100], [244, 129, 61, 255]],
  ['LIST', 'the crown of the tree', [342, 64], RED],
  ['LIST', 'the trunk', [340, 180], [138, 90, 43, 255]],
  ['JAJE', 'the head of the chick', [210, 60], [255, 214, 92, 255]],
  ['JAJE', 'the egg', [190, 150], [255, 247, 230, 255]],
  ['JAJE', 'the edge of the egg, in front of the chick', [187, 118], [255, 247, 230, 255]],
  ['GOL', 'the ball', [234, 150], [255, 255, 255, 255]],
  ['GOL', 'the middle of the ball', [214, 172], [52, 73, 90, 255]],
  ['GOL', 'the net', [104, 100], [169, 188, 200, 255]],
  ['SLON', 'the body', [300, 100], [169, 188, 200, 255]],
  ['SLON', 'the ear', [195, 95], [195, 208, 216, 255]],
  ['SLON', 'the trunk', [70, 175], [169, 188, 200, 255]],
  ['VUK', 'the head', [148, 60], [143, 166, 181, 255]],
  ['VUK', 'the left ear', [98, 35], [143, 166, 181, 255]],
  ['VUK', 'the tail', [360, 170], [143, 166, 181, 255]],
  ['VUK', 'the moon', [352, 48], [255, 241, 196, 255]],
  ['LAV', 'the face', [154, 60], [255, 214, 92, 255]],
  ['LAV', 'the mane', [90, 90], [201, 112, 46, 255]],
  ['LAV', 'the end of the tail', [361, 102], [201, 112, 46, 255]],
  ['KIT', 'the whale', [200, 110], [127, 185, 220, 255]],
  ['KIT', 'the left jet', [146, 26], [46, 143, 192, 255]],
  ['KIT', 'the sea', [210, 230], [46, 143, 192, 255]],
  ['VLAK', 'the first wagon', [30, 170], YELLOW],
  ['VLAK', 'the engine', [350, 160], RED],
  ['VLAK', 'the smoke', [336, 26], [195, 208, 216, 255]],
  ['AVION', 'the nose', [340, 140], [247, 250, 251, 255]],
  ['AVION', 'the wing', [215, 160], RED],
  ['AVION', 'a cloud', [74, 185], [255, 255, 255, 255]],
  ['KRAVA', 'the body', [300, 140], [255, 255, 255, 255]],
  ['KRAVA', 'the mouth', [135, 126], [247, 168, 184, 255]],
  ['KRAVA', 'the end of the tail', [361, 170], [52, 73, 90, 255]],
  ['PAS', 'the head', [149, 60], [227, 178, 122, 255]],
  ['PAS', 'the left ear', [78, 90], [138, 90, 43, 255]],
  ['PAS', 'the right ear', [220, 90], [138, 90, 43, 255]],
  ['PAS', 'the end of the tail', [350, 92], [201, 138, 75, 255]],
  ['MEDO', 'the belly', [210, 190], [227, 178, 122, 255]],
  ['MEDO', 'the left ear', [139, 35], [227, 178, 122, 255]],
  ['MEDO', 'the honey', [340, 168], YELLOW],
  ['RIBA', 'the fish', [250, 100], [244, 129, 61, 255]],
  ['RIBA', 'the tail', [315, 100], YELLOW],
  ['RIBA', 'the highest bubble', [54, 30], [255, 255, 255, 255]],
  ['ROBOT', 'the lamp of the big robot', [210, 18], RED],
  ['ROBOT', 'the left small robot', [58, 185], [247, 168, 184, 255]],
  ['ROBOT', 'the right small robot', [336, 185], [127, 185, 220, 255]],
  ['ROBOT', 'the raised hand', [300, 77], [52, 73, 90, 255]],
  ['ZEC', 'the head', [176, 75], [232, 213, 192, 255]],
  ['ZEC', 'the left ear', [146, 36], [247, 168, 184, 255]],
  ['ZEC', 'the carrot', [66, 160], [244, 129, 61, 255]],
  ['OVCA', 'the wool', [250, 120], [255, 255, 255, 255]],
  ['OVCA', 'the face', [130, 112], [249, 217, 194, 255]],
  ['OVCA', 'the left ear', [64, 106], [249, 217, 194, 255]],
  ['MAČAK', 'the head', [194, 80], [244, 162, 89, 255]],
  ['MAČAK', 'the left eye', [155, 84], [183, 223, 140, 255]],
  ['MAČAK', 'the end of the tail', [338, 116], [244, 162, 89, 255]],
  ['MIŠ', 'the face', [174, 90], [195, 208, 216, 255]],
  ['MIŠ', 'the nose', [174, 136], RED],
  ['MIŠ', 'the cheese', [70, 172], YELLOW],
  ['MUHA', 'the body', [230, 130], [92, 116, 133, 255]],
  ['MUHA', 'the left eye', [160, 118], RED],
  ['MUHA', 'the left wing', [245, 50], [221, 241, 250, 255]],
  ['FEN', 'the hair dryer', [210, 100], [155, 120, 196, 255]],
  ['FEN', 'the button', [265, 164], YELLOW],
  ['FEN', 'the end of a wave', [40, 62], [46, 143, 192, 255]],
  ['VOĆE', 'the apple', [194, 100], RED],
  ['VOĆE', 'the banana', [120, 70], [255, 214, 92, 255]],
  ['VOĆE', 'the bowl', [210, 185], [127, 185, 220, 255]],
  ['PUŽ', 'the head', [90, 110], [244, 194, 122, 255]],
  ['PUŽ', 'the shell', [180, 90], RED],
  ['PUŽ', 'the right eye', [108, 49], [18, 48, 74, 255]],
  ['ANĐEO', 'the face', [210, 90], [249, 217, 194, 255]],
  ['ANĐEO', 'the left wing', [100, 120], [234, 246, 251, 255]],
  ['ANĐEO', 'the right star', [352, 50], YELLOW],
  ['KRALJ', 'the crown', [190, 45], YELLOW],
  ['KRALJ', 'the face', [210, 70], [249, 217, 194, 255]],
  ['KRALJ', 'the beard', [210, 160], [255, 255, 255, 255]],
  ['KONJ', 'the body', [250, 130], [201, 138, 75, 255]],
  ['KONJ', 'the mane', [196, 80], [110, 69, 32, 255]],
  ['KONJ', 'the end of the tail', [370, 178], [110, 69, 32, 255]],
  ['DŽIP', 'the side', [240, 118], [79, 163, 91, 255]],
  ['DŽIP', 'the window', [160, 70], [191, 228, 242, 255]],
  ['DŽIP', 'the left big wheel', [127, 210], [52, 73, 90, 255]],
  ['private', 'Timo', [210, 166], [195, 208, 216, 255]],
  ['ATOM', 'the middle', [210, 121], YELLOW],
  ['ATOM', 'the ball on the blue ring', [390, 120], MINT],
  ['ATOM', 'the ball on the red ring', [157, 21], MINT],
  ['ATOM', 'the ball on the yellow ring', [157, 219], MINT],
])('%s starts as it is drawn: %s', async (id, _what, [x, y], color) => {
  expect((await draw(id, 0)).at(x, y)).toEqual(color);
});

test.each(ids)(
  '%s is pale until the word is finished, and as light where parts overlap',
  async (id) => {
    const pale = await draw(id, 0, false);
    const alphas = pale.pixels.filter((_, i) => i % 4 === 3);
    expect(Math.max(...alphas)).toBeGreaterThan(40);
    expect(Math.max(...alphas)).toBeLessThan(100);
  },
);

test.each(ids)('%s moves when the word is finished', async (id) => {
  const [first, ...later] = await Promise.all([0, 700, 1900].map((ms) => draw(id, ms)));
  for (const { pixels } of later) expect(Buffer.compare(first.pixels, pixels)).not.toBe(0);
});

test('the balls of the atom stay on their rings', async () => {
  // A quarter of the way round, the ball of the blue ring is at its lowest point.
  const quarter = await draw('ATOM', 1000);
  expect(quarter.at(210, 170)).toEqual(MINT);
});

test('the rocket flies out on the right and comes back from the left to its place', async () => {
  const filled = async (ms: number) => {
    const { at } = await draw('TIMO', ms);
    return Array.from({ length: SCENE.width }, (_, x) => x).filter((x) => at(x, 120)[3] > 0);
  };
  const leaving = await filled(2000);
  expect(leaving[0]).toBeGreaterThan(60);
  expect(leaving.at(-1)).toBe(SCENE.width - 1);
  const coming = await filled(3800);
  expect(coming[0]).toBe(0);
  expect(coming.at(-1)).toBeLessThan(380);
  expect((await draw('TIMO', 5000)).at(370, 120)).toEqual(RED);
});

/** How far the drawing reaches past the box of the scene, on each side, at any of these moments. */
async function outside(id: string, moments: number[]) {
  const room = 30;
  const [width, height] = [SCENE.width + 2 * room, SCENE.height + 2 * room];
  const image = await headless.drawOffscreen(
    headless.makeOffscreenSurface(width, height),
    <Group transform={[{ translateX: room }, { translateY: room }]}>
      {moments.map((ms) => (
        <SceneDrawing
          key={ms}
          word={id}
          finished
          ms={{ value: ms, get: () => ms } as SharedValue<number>}
        />
      ))}
    </Group>,
  );
  const pixels = image.readPixels() as Uint8Array;
  const past = { left: 0, right: 0, top: 0, bottom: 0 };
  for (let i = 0; i < width * height; i++) {
    if (pixels[i * 4 + 3] === 0) continue;
    const [x, y] = [(i % width) - room, Math.floor(i / width) - room];
    past.left = Math.max(past.left, -x);
    past.right = Math.max(past.right, x + 1 - SCENE.width);
    past.top = Math.max(past.top, -y);
    past.bottom = Math.max(past.bottom, y + 1 - SCENE.height);
  }
  return past;
}
const every40 = (length: number) => Array.from({ length: length / 40 }, (_, i) => i * 40);

test.each(ids)('nothing of %s is cut at the edge while it moves', async (id) => {
  const past = await outside(id, every40(5000));
  // These leave at one side and come in on the left. Only while they rest they are all there.
  if (['TIMO', 'AUTO', 'VLAK', 'AVION', 'GOL'].includes(id))
    Object.assign(past, { left: 0, right: 0 });
  expect(past).toEqual({ left: 0, right: 0, top: 0, bottom: 0 });
});

test('nothing of the rocket is cut while it rests', async () => {
  expect(await outside('TIMO', every40(800))).toEqual({ left: 0, right: 0, top: 0, bottom: 0 });
});

/** The first and last column, at this height, where the drawing has this colour. */
async function across(id: string, ms: number, y: number, color: number[]) {
  const { at } = await draw(id, ms);
  const columns = Array.from({ length: SCENE.width }, (_, x) => x);
  const filled = columns.filter((x) => String(at(x, y)) === String(color));
  return { first: filled[0], last: filled.at(-1) };
}

test.each<[string, number, number[]]>([
  ['AUTO', 160, RED],
  ['VLAK', 160, RED],
  ['AVION', 150, RED],
])('%s leaves on the right, comes in from the left and stops at its place', async (id, y, red) => {
  const start = await across(id, 0, y, red);
  expect((await across(id, 1200, y, red)).first).toBeGreaterThan(start.first + 40);
  expect((await across(id, RIDE.start + RIDE.length / 2, y, red)).first).toBeUndefined();
  expect((await across(id, 3000, y, red)).last).toBeLessThan(start.last! - 40);
  // The plane goes on a little up and down, so its slanted wing may be a few columns off.
  const end = await across(id, 6000, y, red);
  expect(Math.abs(end.first - start.first)).toBeLessThan(id === 'AVION' ? 8 : 1);
});

test('the car stands as it was drawn when its ride is over, and nothing of it is cut', async () => {
  const drawn = await draw('AUTO', 0);
  for (const ms of [5000, 60_000]) {
    expect(Buffer.compare((await draw('AUTO', ms)).pixels, drawn.pixels)).toBe(0);
  }
  expect(await outside('AUTO', [4100, 4200, 5000])).toEqual({
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  });
});

test('the train stands at its place while the smoke goes on, and nothing of it is cut', async () => {
  const moments = every40(6000).map((ms) => ms + 5000);
  expect(await outside('VLAK', moments)).toEqual({ left: 0, right: 0, top: 0, bottom: 0 });
  const [drawn, later] = [await draw('VLAK', 0), await draw('VLAK', 60_000)];
  const below = 60 * SCENE.width * 4; // the smoke is above
  expect(Buffer.compare(later.pixels.slice(below), drawn.pixels.slice(below))).toBe(0);
});

test('the wheels turn while the car moves', async () => {
  const hub = async (ms: number, x: number) => {
    const { at } = await draw('AUTO', ms);
    return [0, 1, 2, 3, 4, 5, 6, 7].map((i) =>
      at(x + 9 * Math.cos((i * Math.PI) / 4), 190 + 9 * Math.sin((i * Math.PI) / 4)).join(),
    );
  };
  const ms = 1000;
  expect(await hub(ms, 126 + rideAt(ms))).not.toEqual(await hub(0, 126));
});

const standing =
  'KIT AUTO MAMUT SAT LIST JAJE KRAVA PAS MEDO RIBA ROBOT GOL ZEC OVCA MUHA FEN MAČAK VOĆE MIŠ PUŽ KRALJ KONJ DŽIP'.split(
    ' ',
  );
test.each(standing)('the ground, the road or the sea of %s stays where it is', async (id) => {
  const [first, ...later] = await Promise.all([0, 700, 1200, 1900, 3000].map((ms) => draw(id, ms)));
  const bottom = 226 * SCENE.width * 4;
  for (const { pixels } of later) {
    expect(Buffer.compare(pixels.slice(bottom), first.pixels.slice(bottom))).toBe(0);
  }
});

test('the apple hops out of the bowl and lands again, and the bowl stays', async () => {
  const [drawn, up, down] = await Promise.all([0, 503, 1005].map((ms) => draw('VOĆE', ms)));
  expect(up.at(194, 50)).toEqual(RED); // above its place
  for (const { at } of [drawn, down]) expect(at(194, 50)).not.toEqual(RED);
  const bowl = 128 * SCENE.width * 4;
  expect(Buffer.compare(up.pixels.slice(bowl), drawn.pixels.slice(bowl))).toBe(0);
});

test('the crown is in the air above the head of the king and lands on it again', async () => {
  const [drawn, up, down] = await Promise.all([0, 750, 2200].map((ms) => draw('KRALJ', ms)));
  expect(drawn.at(210, 60)).not.toEqual([0, 0, 0, 0]);
  expect(up.at(210, 60)).toEqual([0, 0, 0, 0]); // the gap between them
  expect(Buffer.compare(down.pixels, drawn.pixels)).toBe(0);
});

test('the long hand of the clock goes around once and stays at 12', async () => {
  const HAND = [18, 48, 74, 255];
  const quarter = await draw('SAT', 1000); // between two shakes
  expect(quarter.at(236, 116)).toEqual(HAND);
  expect(quarter.at(210, 90)).toEqual([255, 255, 255, 255]);
  const [drawn, later] = [await draw('SAT', 0), await draw('SAT', 17_000)];
  expect(Buffer.compare(later.pixels, drawn.pixels)).toBe(0);
});

test('the chick ducks behind the egg and comes up again', async () => {
  const [drawn, down, up] = await Promise.all([0, 1200, 3000].map((ms) => draw('JAJE', ms)));
  expect(down.at(160, 80)[3]).toBe(0); // its head was here
  const egg = 130 * SCENE.width * 4;
  expect(Buffer.compare(down.pixels.slice(egg), drawn.pixels.slice(egg))).toBe(0);
  expect(Buffer.compare(up.pixels, drawn.pixels)).toBe(0);
});

test('the ball rolls out on the left and into the goal again, then the net shakes', async () => {
  const drawn = await draw('GOL', 0);
  const ball = [52, 73, 90, 255];
  expect(drawn.at(214, 172)).toEqual(ball);
  expect((await draw('GOL', SHOT.kick)).at(214, 172)).not.toEqual(ball); // it is out
  expect((await draw('GOL', SHOT.kick + 500)).at(214, 172)).not.toEqual(ball); // on its way
  const net = await draw('GOL', SHOT.goal + 50);
  expect(net.at(214, 172)).toEqual(ball);
  expect(net.at(104, 100)).not.toEqual(drawn.at(104, 100));
  for (const ms of [SHOT.goal + SHOT.shake, 60_000]) {
    expect(Buffer.compare((await draw('GOL', ms)).pixels, drawn.pixels)).toBe(0);
  }
});

test('the clouds slide to the left and come in again on the right', async () => {
  const left = async (ms: number) => (await across('AVION', ms, 190, [255, 255, 255, 255])).first;
  expect(await left(1000)).toBeLessThan((await left(0))!);
  expect(await left(5000)).toBeGreaterThan(300);
});
