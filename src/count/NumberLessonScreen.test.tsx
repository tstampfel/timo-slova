import { act } from 'react';
import { createRoot, type Root } from 'test-renderer'; // comes with jest-expo

import { numbers } from '../../content/numbers';
import { currentProgress } from '../storage/currentProgress';
import type { Progress } from '../types';
import { NumberLessonScreen } from './NumberLessonScreen';

let mockWritten: (ink: []) => void;
const mockCounting = jest.fn();
jest.mock('../lesson/LessonScreen', () => ({
  LessonScreen: ({ onNext }: { onNext: typeof mockWritten }) => {
    mockWritten = onNext;
    return null;
  },
}));
jest.mock('./CountingScreen', () => ({
  CountingScreen: ({ value, confetti }: { value: number; confetti: string | null }) => {
    mockCounting(value, confetti);
    return null;
  },
}));
jest.mock('./TensScreen', () => ({ TensScreen: () => null })); // see numbers-session.test.tsx
jest.mock('../storage/currentProgress', () => ({ currentProgress: jest.fn() }));

let root: Root;
beforeEach(() => {
  jest.clearAllMocks();
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  root = createRoot();
});
afterEach(() => act(async () => root.unmount()));

test.each([
  { value: 3, done: [1, 2], size: 'small' },
  { value: 5, done: [1, 2, 3, 4], size: 'big' },
  { value: 5, done: [1, 2, 3, 4, 5], size: 'small' },
  { value: 0, done: [6, 7, 8, 9], size: 'big' },
  { value: 10, done: [], size: 'big' },
])('$value after $done: the counting has the $size confetti', async ({ value, done, size }) => {
  const before: Progress = { version: 1, glyphs: {}, words: [], numbers: done, hand: 'right' };
  jest.mocked(currentProgress).mockResolvedValue(before);
  const number = numbers.find((lesson) => lesson.value === value)!;
  await act(async () =>
    root.render(<NumberLessonScreen number={number} onNext={() => {}} onHome={() => {}} />),
  );
  for (let i = 0; i < number.glyphs.length; i++) {
    expect(mockCounting).not.toHaveBeenCalled();
    await act(async () => mockWritten([]));
  }
  expect(mockCounting).toHaveBeenLastCalledWith(value, size);
});
