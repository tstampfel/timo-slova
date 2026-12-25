import { act } from 'react';
import { StyleSheet } from 'react-native';
import { createRoot, type Root } from 'test-renderer';

import { NextButton } from './NextButton';

// A Skia canvas shows its drawing some frames after the text around it.
jest.mock('@shopify/react-native-skia', () => ({
  Canvas: () => 'canvas',
  Group: () => null,
  Path: () => null,
}));

let root: Root;
beforeEach(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  root = createRoot();
  await act(async () => root.render(<NextButton onPress={() => {}} />));
});
afterEach(async () => act(async () => root.unmount()));

test('the arrow is made of views, so it appears together with the text', () => {
  expect(JSON.stringify(root.container.toJSON())).not.toContain('canvas');
  const bars = root.container
    .queryAll((node) => !!node.props.style)
    .map((node) => StyleSheet.flatten(node.props.style))
    .filter(({ transform }) => transform);

  // Where the lines of the arrow start and end, on the 24 x 24 grid of the icons.
  const grid = (at: number) => Math.round((at * 24) / 34);
  const ends = bars.map(({ left, top, width, height, transform }) => {
    const angle = (parseFloat(transform[0].rotate) * Math.PI) / 180;
    const reach = (width - height) / 2; // the round ends stick out by half the thickness
    const at = (side: number) => [
      grid(left + width / 2 + side * reach * Math.cos(angle)),
      grid(top + height / 2 + side * reach * Math.sin(angle)),
    ];
    return [at(-1), at(1)];
  });
  const tip = [19, 12];
  expect(ends).toEqual([
    [[5, 12], tip],
    [[13, 6], tip],
    [[13, 18], tip],
  ]);
});
