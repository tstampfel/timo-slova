import { Group } from '@shopify/react-native-skia';
import { Pressable, StyleSheet } from 'react-native';

import { CardPicture } from '../machine/MachineDrawings';
import { StillCanvas } from '../ui/StillCanvas';

const SIZE = 160;

/** Opens Timo's machine. */
export function MachineCard({ onOpen }: { onOpen: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Timov stroj"
      onPress={onOpen}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <StillCanvas style={styles.picture} pointerEvents="none">
        <Group transform={[{ scale: SIZE / 200 }]}>
          <CardPicture />
        </Group>
      </StillCanvas>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { width: SIZE, height: SIZE, borderRadius: 28, backgroundColor: '#FFF1C4' },
  picture: { width: SIZE, height: SIZE },
  pressed: { transform: [{ scale: 0.96 }] },
});
