import { Canvas, Group, Path } from '@shopify/react-native-skia';
import { StyleSheet, useWindowDimensions } from 'react-native';

/** The green hills behind a screen, stretched from the design's 1280 x 800 to the whole window. */
export function Hills() {
  const { width, height } = useWindowDimensions();

  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Group transform={[{ scaleX: width / 1280 }, { scaleY: height / 800 }]}>
        <Path path="M0 560 Q300 460 640 540 T1280 510 V800 H0 Z" color="#9BD6BC" />
        <Path path="M0 680 Q320 600 660 680 T1280 660 V800 H0 Z" color="#4FA886" />
      </Group>
    </Canvas>
  );
}
