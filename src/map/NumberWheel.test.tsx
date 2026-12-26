import { act, type ReactNode, type Ref, useImperativeHandle as mockUseHandle } from 'react';
import { createRoot } from 'test-renderer'; // comes with jest-expo

import { NumberWheel } from './NumberWheel';

const mockRedraw = jest.fn();
jest.mock('@shopify/react-native-skia', () => ({
  Canvas: ({ ref }: { ref: Ref<object> }) => {
    mockUseHandle(ref, () => ({ redraw: mockRedraw }));
    return null;
  },
  Group: () => null,
  Path: () => null,
}));
jest.mock('./Moves', () => ({
  Bounce: ({ children }: { children: ReactNode }) => children,
  Pop: ({ children }: { children: ReactNode }) => children,
}));

test('the wheel that pops up asks to be drawn once more, so it is never empty', async () => {
  jest.useFakeTimers();
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const root = createRoot();
  const wheel = (popped: boolean) => (
    <NumberWheel value={3} status="next" popped={popped} onOpen={() => {}} />
  );
  await act(async () => root.render(wheel(false)));
  await act(async () => jest.advanceTimersByTime(1000));
  mockRedraw.mockClear();
  await act(async () => root.render(wheel(true)));
  await act(async () => jest.advanceTimersByTime(1000));
  expect(mockRedraw).toHaveBeenCalledTimes(1);
  await act(async () => root.unmount());
  jest.useRealTimers();
});
