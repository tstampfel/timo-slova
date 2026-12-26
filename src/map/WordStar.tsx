import { Canvas, Group, Path } from '@shopify/react-native-skia';
import { Pressable, StyleSheet } from 'react-native';

const STAR = 'M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z'; // on a 24 x 24 grid

/** At the end of the path. Show it only when there is a word to play. */
export function WordStar({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Čarobna riječ"
      onPress={onPress}
      style={({ pressed }) => [styles.star, pressed && styles.pressed]}
    >
      <Canvas style={styles.icon} pointerEvents="none">
        <Group transform={[{ scale: 72 / 24 }]}>
          <Path path={STAR} color="#FFC533" />
        </Group>
      </Canvas>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  star: {
    position: 'absolute',
    left: 1112, // beside the button under the fifth letter
    top: 500, // under the robot card
    width: 120,
    height: 120,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#12304A',
  },
  pressed: { transform: [{ scale: 0.96 }] },
  icon: { width: 72, height: 72 },
});
