import { Pressable, StyleSheet } from 'react-native';

import { Icon } from './Icon';

const AGAIN = ['M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8', 'M21 3v5h-5'];

/** The round arrow beside the last "Dalje" of a game: the same game once more. */
export function AgainButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Još jednom"
      onPress={onPress}
      style={styles.button}
    >
      <Icon paths={AGAIN} size={44} color="#12304A" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
});
