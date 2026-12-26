import { StyleSheet, Text, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';

import { useFingers } from '../count/useFingers';

/**
 * "Gotovo". Not a Pressable: that would lose the tap while another finger is on the box of cogs, see
 * useFingers. As the cogs it reacts when a finger lands. Keep `onPress` stable.
 */
export function FinishButton({ onPress }: { onPress: () => void }) {
  const gesture = useFingers(onPress);
  return (
    <GestureDetector gesture={gesture}>
      <View
        collapsable={false}
        accessible
        accessibilityRole="button"
        accessibilityLabel="Gotovo"
        // The click of a screen reader is not a touch.
        accessibilityActions={ACTIVATE}
        onAccessibilityAction={onPress}
        style={styles.button}
      >
        <Text style={styles.text}>Gotovo</Text>
      </View>
    </GestureDetector>
  );
}

const ACTIVATE = [{ name: 'activate' }];

const styles = StyleSheet.create({
  button: {
    flex: 1,
    borderRadius: 60,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1F8A6D',
  },
  text: { fontFamily: 'Baloo2_700Bold', fontSize: 46, lineHeight: 60, color: '#FFFFFF' },
});
