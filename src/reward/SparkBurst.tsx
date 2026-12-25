import { Canvas, Group } from '@shopify/react-native-skia';
import { StyleSheet, useWindowDimensions } from 'react-native';

import type { Point } from '../types';
import { useClock } from '../ui/useClock';
import { Sparks } from './RewardDrawings';

/** One burst of sparks over the whole screen. `from` is on the 1280 x 800 screen of the designs. */
export function SparkBurst({ from }: { from: Point }) {
  const { width, height } = useWindowDimensions();
  const clock = useClock();
  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Group transform={[{ scaleX: width / 1280 }, { scaleY: height / 800 }]}>
        <Sparks from={from} {...clock} />
      </Group>
    </Canvas>
  );
}
