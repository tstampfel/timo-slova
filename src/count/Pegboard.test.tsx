import { act, type ReactNode } from 'react';
import { createRoot } from 'test-renderer'; // comes with jest-expo

import { Pegboard } from './Pegboard';

// Only the colours: taps are tested with the counting screen, the places in layout.test.ts.
jest.mock('@shopify/react-native-skia', () => {
  const Children = ({ children }: { children?: ReactNode }) => children;
  const Path = ({ color }: { color: string }) => `${color} `;
  return { Canvas: Children, Group: Children, Circle: () => null, Path };
});
jest.mock('react-native-gesture-handler', () => ({
  GestureDetector: ({ children }: { children?: ReactNode }) => children,
  useManualGesture: jest.fn(),
}));

/** The cogs from left to right: yellow or grey. */
async function cogs(lit?: number) {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const root = createRoot({ textComponentTypes: ['RCTText', 'View'] });
  await act(async () =>
    root.render(<Pegboard value={3} height={164} cogs={[0, 1, 2]} lit={lit} onTap={() => {}} />),
  );
  const colours = JSON.stringify(root.container.toJSON()).match(/#FFC533|#D3DEE4/g);
  await act(async () => root.unmount());
  return colours?.map((colour) => (colour === '#FFC533' ? 'yellow' : 'grey'));
}

test('cogs are yellow, and while Timo counts only those he has counted', async () => {
  expect(await cogs()).toEqual(['yellow', 'yellow', 'yellow']);
  expect(await cogs(1)).toEqual(['yellow', 'grey', 'grey']);
  expect(await cogs(3)).toEqual(['yellow', 'yellow', 'yellow']);
});
