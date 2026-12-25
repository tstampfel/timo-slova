import { act, useImperativeHandle as mockUseHandle, type Ref } from 'react';
import { createRoot } from 'test-renderer'; // comes with jest-expo

import { StillCanvas } from './StillCanvas';

const mockRedraw = jest.fn();
jest.mock('@shopify/react-native-skia', () => ({
  Canvas: ({ ref, children }: { ref: Ref<object>; children: React.ReactNode }) => {
    mockUseHandle(ref, () => ({ redraw: mockRedraw }));
    return children;
  },
}));

beforeEach(() => {
  jest.useFakeTimers();
  mockRedraw.mockClear();
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
});
afterEach(() => jest.useRealTimers());

test('it asks for one more drawing after it was put on the screen', async () => {
  const root = createRoot();
  await act(async () => root.render(<StillCanvas>{null}</StillCanvas>));
  expect(mockRedraw).not.toHaveBeenCalled();
  await act(async () => jest.advanceTimersByTime(1000));
  expect(mockRedraw).toHaveBeenCalledTimes(1);
  await act(async () => root.unmount());
});

test('it asks for nothing when it is gone before that', async () => {
  const root = createRoot();
  await act(async () => root.render(<StillCanvas>{null}</StillCanvas>));
  await act(async () => root.unmount());
  await act(async () => jest.advanceTimersByTime(1000));
  expect(mockRedraw).not.toHaveBeenCalled();
});
