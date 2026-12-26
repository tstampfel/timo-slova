import { act } from 'react';
import { StyleSheet } from 'react-native';
import { createRoot } from 'test-renderer'; // comes with jest-expo

import { AgainButton } from './AgainButton';

jest.mock('./Icon', () => ({ Icon: 'Icon' }));

test('the round arrow is white on a dark blue circle, and big enough to tap', async () => {
  const onPress = jest.fn();
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const root = createRoot();
  await act(async () => root.render(<AgainButton onPress={onPress} />));
  const [button] = root.container.queryAll((n) => n.props.accessibilityLabel === 'Još jednom');
  const { width, height, backgroundColor } = StyleSheet.flatten(button.props.style);
  expect([width, height, backgroundColor]).toEqual([96, 96, '#12304A']);
  expect(root.container.queryAll((n) => n.type === 'Icon')[0].props.color).toBe('#FFFFFF');
  await act(async () => root.unmount());
});
