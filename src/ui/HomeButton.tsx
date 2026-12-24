import { Canvas, Group, Path } from '@shopify/react-native-skia';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

/** The house in the top left corner that leads back to the start screen. */
export function HomeButton() {
  const router = useRouter();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Natrag na početak"
      onPress={() => router.dismissTo('/')}
      style={styles.home}
    >
      <Canvas style={styles.icon} pointerEvents="none">
        <Group transform={[{ scale: 38 / 24 }]}>
          <Path
            path="M4 11 12 4l8 7v9h-5v-6H9v6H4z"
            color="#12304A"
            style="stroke"
            strokeWidth={2.6}
            strokeCap="round"
            strokeJoin="round"
          />
        </Group>
      </Canvas>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  home: {
    position: 'absolute',
    left: 32,
    top: 24,
    width: 72,
    height: 72,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  icon: { width: 38, height: 38 },
});
