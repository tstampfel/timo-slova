import { Canvas, Group, Path } from '@shopify/react-native-skia';
import { useIsFocused, useRouter } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { useJustOpened } from './useJustOpened';

type Props = { to?: '/' | '/letters' | '/numbers' | '/letter-games'; label?: string };

/**
 * The house in the top left corner of a map that leads back to the start screen, or of a page
 * above a map that leads one step back. Every screen above has its own house in the same place, so a late
 * second tap on that one lands here.
 */
export function HomeButton({ to = '/', label = 'Natrag na početak' }: Props) {
  const router = useRouter();
  const justOpened = useJustOpened(useIsFocused());

  function goHome() {
    if (!justOpened()) router.dismissTo(to);
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={goHome}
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
