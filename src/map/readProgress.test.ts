import { freshProgress, loadProgress, saveProgress } from '../storage/progress';
import { readProgress } from './readProgress';

jest.mock('../storage/progress', () => ({
  freshProgress: jest.requireActual('../storage/progress').freshProgress,
  loadProgress: jest.fn(),
  saveProgress: jest.fn(),
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const load = jest.mocked(loadProgress);
const saved = { ...freshProgress(), words: ['MAMA'] };

beforeEach(() => load.mockReset());

test('a failed read is tried once more', async () => {
  load.mockRejectedValueOnce(new Error('busy')).mockResolvedValueOnce(saved);
  expect(await readProgress()).toBe(saved);
  expect(load).toHaveBeenCalledTimes(2);
});

test('after two failed reads the map is empty and nothing is saved', async () => {
  load.mockRejectedValue(new Error('broken'));
  expect(await readProgress()).toEqual(freshProgress());
  expect(load).toHaveBeenCalledTimes(2);
  expect(saveProgress).not.toHaveBeenCalled();
});
