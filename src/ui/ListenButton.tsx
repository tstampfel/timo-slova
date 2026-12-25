import { Pressable, StyleSheet } from 'react-native';

import { Icon } from './Icon';

const SPEAKER = 'M4 9.5h3.5L12 5.5v13l-4.5-4H4z';
const SOUND_WAVES = 'M15.5 9a4.5 4.5 0 0 1 0 6M18.3 6.5a8 8 0 0 1 0 11';
export const LOUDSPEAKER = [SPEAKER, SOUND_WAVES];

/** The speaker: Timo says it again. */
export function ListenButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Poslušaj glas"
      onPress={onPress}
      style={styles.button}
    >
      <Icon paths={LOUDSPEAKER} size={40} color="#FFFFFF" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 72,
    height: 72,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F0563F',
  },
});
