import { act, type ComponentProps } from 'react';
import { createRoot, type Root, type TestInstance } from 'test-renderer'; // comes with jest-expo

import { WORLDS } from '../map/lettersMap';
import { freshProgress } from '../storage/progress';
import type { Progress } from '../types';
import { sayAll } from '../voice';
import { partsOf } from './parts';
import type { Workshop } from './WorkshopDrawings';
import { WorkshopScreen } from './WorkshopScreen';

// The real screen. Only the drawings, the voice and the storage are replaced.
let mockWorkshop: ComponentProps<typeof Workshop>;
jest.mock('./WorkshopDrawings', () => ({
  FLY_MS: 600,
  Workshop: (props: typeof mockWorkshop) => {
    mockWorkshop = props;
    return null;
  },
}));
jest.mock('../ui/StillCanvas', () => ({
  StillCanvas: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('@shopify/react-native-skia', () => ({
  Canvas: () => null,
  Group: () => null,
  Path: () => null,
}));
jest.mock('../timo/Timo', () => ({ Timo: () => null }));
jest.mock('../voice', () => ({
  sayAll: jest.fn(async () => {}),
  stop: jest.fn(),
  isSpeaking: async () => true,
}));
jest.mock('@react-native-async-storage/async-storage', () => ({}));
let mockProgress: Progress;
const mockAdd = jest.fn();
jest.mock('../storage/currentProgress', () => ({
  currentProgress: async () => mockProgress,
  addRobotPart: (letter: string) => mockAdd(letter),
}));

const [RAKETA] = WORLDS;
const onDone = jest.fn();
const onLeave = jest.fn();
let root: Root;

async function open(world: (typeof WORLDS)[number], done: string[], robotParts?: string[]) {
  const lastSeen = '2030-01-01T10:00:00.000Z';
  const glyphs = done.map((id) => [id, { done: true, missesPerStroke: [0], lastSeen }]);
  mockProgress = { ...freshProgress(), glyphs: Object.fromEntries(glyphs), robotParts };
  await act(async () => root.render(<WorkshopScreen {...{ world, onDone, onLeave }} />));
}

const text = (node: TestInstance | string): string =>
  typeof node === 'string' ? node : node.children.map(text).join('');
const buttons = () =>
  root.container.queryAll((node) => node.props.accessibilityRole === 'button').map(nameOf);
const nameOf = (node: TestInstance): string => node.props.accessibilityLabel ?? text(node);
const wait = (ms: number) => act(async () => jest.advanceTimersByTime(ms));

async function press(name: string, times = 1) {
  const [button] = root.container.queryAll(
    (node) => node.props.accessibilityRole === 'button' && nameOf(node) === name,
  );
  await act(async () => {
    for (let i = 0; i < times; i++) button.props.onClick();
  });
}
/** The name of the part on the rope. */
const hanging = () => buttons().find((name) => name !== 'Natrag' && name !== 'Dalje');
const said = () => jest.mocked(sayAll).mock.calls.map(([ids]) => ids.join());

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  root = createRoot();
});
afterEach(async () => {
  await act(async () => root.unmount());
  jest.useRealTimers();
});

test.each(WORLDS.map((world) => [world.name, world] as const))(
  'the child builds the whole robot of %s, part by part',
  async (_, world) => {
    await open(world, world.letters);
    await wait(600); // see useJustOpened
    for (let on = 0; on < world.letters.length; on++) {
      expect(mockWorkshop.parts).toEqual(partsOf(world).slice(0, on));
      expect(mockWorkshop.next).toBe(partsOf(world)[on]);
      expect(buttons()).not.toContain('Dalje');
      await press(hanging()!);
      expect(mockAdd).toHaveBeenLastCalledWith(world.letters[on]);
      expect(mockWorkshop.flying).toBe(true);
      await wait(600);
    }
    expect(mockWorkshop.parts).toEqual(partsOf(world));
    expect(mockWorkshop.next).toBeUndefined();
    await wait(1000);
    await press('Dalje');
    expect(onDone).toHaveBeenCalledTimes(1);
  },
);

test('Timo names every part, and says "Bravo!" only after the last one', async () => {
  await open(RAKETA, ['I', 'T', 'A', 'M', 'O'], ['I', 'T', 'A']);
  expect(hanging()).toBe('GLAVA');
  expect(text(root.container)).toContain('Dodirni glavu!');
  await wait(600);
  await press('GLAVA');
  await wait(600);
  await press('ANTENA');
  await wait(600);
  expect(said()).toEqual(['part-head', 'part-antenna', 'bravo']);
});

test.each([[[]], [['I', 'T']], [['I', 'T', 'A', 'M', 'O']]])(
  'when no part waits the child only looks at a robot with the parts of %j',
  async (letters: string[]) => {
    await open(RAKETA, letters, letters);
    await wait(5000);
    expect(mockWorkshop.parts).toEqual(partsOf(RAKETA).slice(0, letters.length));
    expect(text(root.container)).toContain('Tvoj robot');
    expect(buttons()).toEqual(['Natrag']);
    expect(sayAll).not.toHaveBeenCalled();
    await press('Natrag');
    expect(onLeave).toHaveBeenCalledTimes(1);
  },
);

test('a late tap from the screen before does nothing', async () => {
  await open(RAKETA, ['I']);
  await wait(400);
  await press('NOGE');
  expect(mockAdd).not.toHaveBeenCalled();
  await wait(200);
  await press('NOGE');
  expect(mockAdd).toHaveBeenCalledTimes(1);
});

test('a double tap puts on one part, not two', async () => {
  await open(RAKETA, ['I', 'T']);
  await wait(600);
  await press('NOGE', 2);
  await wait(600);
  expect(mockWorkshop.parts).toEqual(['legs']);
  expect(hanging()).toBe('TIJELO');
});
