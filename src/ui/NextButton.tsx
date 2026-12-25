import { Pressable, type StyleProp, StyleSheet, Text, type ViewStyle } from 'react-native';

import { ARROW, Icon } from './Icon';

/** "Dalje", red unless `style` says otherwise. Show it only when Timo has finished talking: see src/voice/afterSpeech.ts. */
export function NextButton(props: { onPress: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={props.onPress}
      style={[styles.button, props.style]}
    >
      <Text style={styles.text}>Dalje</Text>
      <Icon paths={[ARROW]} size={34} color="#FFFFFF" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    height: 80,
    paddingHorizontal: 34,
    borderRadius: 40,
    backgroundColor: '#F0563F',
  },
  text: { fontFamily: 'Baloo2_700Bold', fontSize: 34, lineHeight: 44, color: '#FFFFFF' },
});
