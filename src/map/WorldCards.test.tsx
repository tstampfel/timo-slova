import { readFileSync } from 'node:fs';
import { act } from 'react';
import { StyleSheet, type ViewStyle } from 'react-native';
import { createRoot } from 'test-renderer'; // comes with jest-expo

import { type LettersMap, WORLDS } from './lettersMap';
import { WorldCards } from './WorldCards';

jest.mock('./Moves', () => ({
  Bounce: ({ children }: { children: React.ReactNode }) => children,
}));

const FONT_FILE = 'node_modules/@expo-google-fonts/baloo-2/700Bold/Baloo2_700Bold.ttf';
const CARD_WIDTH = (1280 - 2 * 32 - 6 * 12) / 7;

test('the yellow dot touches no name, also on the current world', async () => {
  const init = jest.requireActual('canvaskit-wasm/bin/full/canvaskit');
  const canvasKit = await init({});
  const typeface = canvasKit.Typeface.MakeFreeTypeFaceFromData(
    new Uint8Array(readFileSync(FONT_FILE)).buffer,
  );
  const font = new canvasKit.Font(typeface, 22);
  const widthOf = (name: string) =>
    [...font.getGlyphWidths(font.getGlyphIDs(name))].reduce((sum, width) => sum + width, 0);

  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const root = createRoot();
  for (const world of WORLDS) {
    for (const current of WORLDS) {
      const map: LettersMap = { session: [], world: current, done: world.letters };
      await act(async () =>
        root.render(
          <WorldCards
            map={map}
            shown={world}
            waiting={[world.name]}
            bounces={false}
            onShow={() => {}}
          />,
        ),
      );
      const [dot] = root.container
        .queryAll((node) => node.type === 'View')
        .map((node) => StyleSheet.flatten(node.props.style) as ViewStyle)
        .filter((style) => style?.width === 18);
      const border = world === current ? 5 : 0;
      const left = CARD_WIDTH - border - Number(dot.right) - 18;
      expect(left).toBeGreaterThan(CARD_WIDTH / 2 + widthOf(world.name) / 2);
      expect(left + 18 - CARD_WIDTH).toBeLessThan(12); // and not the next card
    }
  }
  await act(async () => root.unmount());
});
