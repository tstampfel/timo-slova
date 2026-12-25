import { Circle, Group, Path } from '@shopify/react-native-skia';
import { Pressable, StyleSheet } from 'react-native';

import { StillCanvas } from '../ui/StillCanvas';

const PICTURE = 'M3.5 5h17v14h-17z M3.5 16.5l5-5 4 4 3-3 5 4.5'; // on a 24 x 24 grid
const SIZE = 52;
const COLOR = '#12304A';

/** Opens the album. Show it only when there is a finished word. */
export function AlbumButton({ onOpen }: { onOpen: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Moje riječi"
      onPress={onOpen}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <StillCanvas style={styles.icon} pointerEvents="none">
        <Group transform={[{ scale: SIZE / 24 }]}>
          <Path
            path={PICTURE}
            color={COLOR}
            style="stroke"
            strokeWidth={2.6}
            strokeCap="round"
            strokeJoin="round"
          />
          <Circle cx={15.5} cy={9} r={1.4} color={COLOR} />
        </Group>
      </StillCanvas>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    position: 'absolute',
    left: 1152,
    top: 24,
    width: 96,
    height: 96,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  pressed: { transform: [{ scale: 0.96 }] },
  icon: { width: SIZE, height: SIZE },
});
