import { Pressable, StyleSheet, Text } from 'react-native';

import { Icon } from '../ui/Icon';

type Props = { name: string; icon?: string[]; onOpen: () => void };

/** Opens a game from a map. `icon` are the paths of a picture before the name. */
export function GameCard({ name, icon, onOpen }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      onPress={onOpen}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      {icon && <Icon paths={icon} size={40} color="#F0563F" />}
      <Text style={styles.name}>{name}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    height: 80,
    paddingHorizontal: 28,
    borderRadius: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
  },
  pressed: { transform: [{ scale: 0.96 }] },
  name: { fontFamily: 'Baloo2_700Bold', fontSize: 30, lineHeight: 40, color: '#12304A' },
});
