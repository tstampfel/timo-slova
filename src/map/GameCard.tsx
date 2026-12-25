import { Pressable, StyleSheet, Text } from 'react-native';

/** Opens a game from the numbers map. */
export function GameCard({ name, onOpen }: { name: string; onOpen: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      onPress={onOpen}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <Text style={styles.name}>{name}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    height: 80,
    paddingHorizontal: 28,
    borderRadius: 40,
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  pressed: { transform: [{ scale: 0.96 }] },
  name: { fontFamily: 'Baloo2_700Bold', fontSize: 30, lineHeight: 40, color: '#12304A' },
});
