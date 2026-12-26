import { Canvas, Group, Path } from '@shopify/react-native-skia';
import { StyleSheet, View } from 'react-native';

import { digits, numbers } from '../../content/numbers';
import { sideBySide } from './layout';

const WIDTH = 340;
const LINE_TOP = 60 / 420; // of the height, from docs/design/Brojevi.dc.html
const LINE_BOTTOM = 360 / 420;
const INK_WIDTH = 10; // in units of the writing box

type Props = { value: number; height: number; width?: number };

/** The written number on its card. */
export function NumberCard({ value, height, width = WIDTH }: Props) {
  const glyphs = numbers[value].glyphs.map((id) => digits.find((digit) => digit.id === id)!);
  const shifts = sideBySide(glyphs);
  const top = height * LINE_TOP;
  const bottom = height * LINE_BOTTOM;
  const transform = [
    { translateX: width / 2 },
    { translateY: top },
    { scale: (bottom - top) / 100 },
  ];

  return (
    // The rounded corners are on a View, because a Canvas does not clip to its own.
    <View style={[styles.card, { width, height }]}>
      <Canvas style={styles.canvas}>
        <Path
          path={`M30 ${top}H${width - 30}M30 ${bottom}H${width - 30}`}
          style="stroke"
          strokeWidth={4}
          color="#8CB9D6"
        />
        <Group transform={transform}>
          {glyphs.map(({ strokes }, i) => (
            <Group key={i} transform={[{ translateX: shifts[i] }]}>
              {strokes.map(({ path }) => (
                <Path
                  key={path}
                  path={path}
                  style="stroke"
                  strokeWidth={INK_WIDTH}
                  strokeCap="round"
                  strokeJoin="round"
                  color="#1F8A6D"
                />
              ))}
            </Group>
          ))}
        </Group>
      </Canvas>
    </View>
  );
}

const styles = StyleSheet.create({
  canvas: { flex: 1 },
  card: { borderRadius: 44, overflow: 'hidden', backgroundColor: '#FFFFFF' },
});
