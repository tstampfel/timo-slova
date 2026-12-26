import { act } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { createRoot, type Root } from 'test-renderer'; // comes with jest-expo

import type { MoreRound } from '../engine/whoHasMore';
import { WhoHasMoreScreen } from './WhoHasMoreScreen';

jest.mock('@react-native-async-storage/async-storage', () => ({}));
jest.mock('../ui/Icon', () => ({ Icon: 'Icon', HOUSE: '' }));
jest.mock('../ui/ListenButton', () => ({ LOUDSPEAKER: [] }));
jest.mock('../ui/Hills', () => ({ Hills: 'Hills' }));
jest.mock('../ui/Pop', () => ({ Pop: 'Pop' }));
jest.mock('../timo/Timo', () => ({ Timo: 'Timo' }));
jest.mock('./Friend', () => ({ Friend: 'Friend', COLORS: { left: 'blue', right: 'pink' } }));
jest.mock('./Choice', () => ({ Choice: 'Choice' }));

// A voice that needs one second for each line.
const mockSaid: string[] = [];
let mockTalk = 0;
jest.mock('../voice', () => ({
  stop: () => void mockTalk++,
  sayAll: async (ids: string[], onLine?: (id: string) => void) => {
    const talk = ++mockTalk;
    for (const id of ids) {
      if (talk !== mockTalk) return;
      mockSaid.push(id);
      onLine?.(id);
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  },
  isSpeaking: async () => true,
}));
jest.mock('../voice/afterSpeech', () => ({
  afterSpeech: (said: Promise<void>, onOver: () => void) => {
    let waiting = true;
    said.then(() => waiting && onOver());
    return () => void (waiting = false);
  },
}));

const GAME: MoreRound[] = [
  { left: 4, right: 1, ask: 'more' },
  { left: 1, right: 5, ask: 'more' },
  { left: 5, right: 2, ask: 'less' },
  { left: 2, right: 2, ask: 'more' },
  { left: 2, right: 3, ask: 'more' },
];

let root: Root;
let toState: (state: AppStateStatus) => void;
const onDone = jest.fn();
const wait = async (ms: number) => {
  for (let i = 0; i < ms; i += 100) await act(async () => jest.advanceTimersByTime(100));
};
const labelled = (label: string) =>
  root.container.queryAll(({ props }) => {
    return props.accessibilityLabel === label || props.label === label;
  });
const press = (label: string) =>
  act(async () => {
    const [{ props }] = labelled(label);
    (props.onTap ?? props.onClick ?? props.onPress)({ stopPropagation: () => {} });
  });
const heard = () => mockSaid.splice(0);
const SIDE = { left: 'Lijeva skupina', right: 'Desna skupina', same: 'Isto' };
const win = async (answer: keyof typeof SIDE) => {
  await wait(2500); // the question
  await press(SIDE[answer]);
  await wait(10_500); // the counting and "Bravo!"
};

beforeEach(async () => {
  jest.useFakeTimers();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    toState = listener;
    return { remove: () => {} };
  });
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  heard();
  onDone.mockClear();
  root = createRoot();
  await act(async () =>
    root.render(<WhoHasMoreScreen newGame={() => GAME} onDone={onDone} onHome={() => {}} />),
  );
});
afterEach(async () => {
  await act(async () => root.unmount());
  jest.useRealTimers();
});

test('he asks, counts both groups, praises and asks the next one', async () => {
  await press(SIDE.left); // too early
  await wait(1200);
  await press(SIDE.left);
  await press(SIDE.left);
  await press(SIDE.right);
  await wait(8500);
  const numbers = ['number-1', 'number-2', 'number-3', 'number-4', 'number-1'];
  expect(heard()).toEqual(['who-more', ...numbers, 'bravo', 'who-more']);
});

test('without a tap he asks once more after 8 seconds, and then no more', async () => {
  await wait(8500);
  expect(heard()).toEqual(['who-more']);
  await wait(30_000);
  expect(heard()).toEqual(['who-more']);
});

test('"Isto" is there from the fourth round on, and is named when Timo tells about it', async () => {
  await win('left');
  await win('right');
  expect(labelled('Isto')).toHaveLength(0);
  await wait(2500);
  await press(SIDE.right);
  heard();
  await wait(9900);
  expect(heard().slice(-2)).toEqual(['bravo', 'who-more']);
  expect(labelled('Isto')[0].props.named).toBeUndefined();
  await wait(1000);
  expect(heard()).toEqual(['who-same']);
  expect(labelled('Isto')[0].props.named).toBeDefined();
  await wait(1500);
  expect(labelled('Isto')[0].props.glows).toBe(false);
});

test('after the last round there is the round arrow, and it starts a new game', async () => {
  for (const answer of ['left', 'right', 'right', 'same'] as const) await win(answer);
  expect(onDone).not.toHaveBeenCalled();
  await win('right');
  expect(onDone).toHaveBeenCalledTimes(1);
  expect(labelled('Isto')).toHaveLength(0);
  heard();
  await press('Još jednom');
  await wait(500);
  expect(heard()).toEqual(['who-more']);
  expect(labelled('Još jednom')).toHaveLength(0);
});

test('in the background he is quiet, and then he counts on from the same ball', async () => {
  await wait(1200);
  await press(SIDE.left);
  await wait(1500);
  expect(heard()).toEqual(['who-more', 'number-1', 'number-2']);
  await act(async () => toState('background'));
  await wait(20_000);
  expect(heard()).toEqual([]);
  await act(async () => toState('active'));
  await wait(1500);
  expect(heard()).toEqual(['number-2', 'number-3']);
});

test('after the background a round that was won does not come back', async () => {
  await wait(1200);
  await press(SIDE.left);
  await wait(6700);
  expect(heard().at(-1)).toBe('bravo');
  await act(async () => toState('background'));
  await wait(5000);
  await act(async () => toState('active'));
  await wait(500);
  expect(heard()).toEqual(['who-more']);
  expect(root.container.queryAll(({ type }) => type === 'Pop')).toHaveLength(0);
});
