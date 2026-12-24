import { StyleSheet, Text, View } from 'react-native';

import { Hills } from './Hills';
import { HomeButton } from './HomeButton';

/** Stands in for a screen until it is built. */
export function MapPlaceholder({ text }: { text: string }) {
  return (
    <View style={styles.screen}>
      <Hills />
      <Text style={styles.text}>{text}</Text>
      <HomeButton />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#BFE4F2',
  },
  text: { fontFamily: 'Baloo2_700Bold', fontSize: 64, lineHeight: 80, color: '#12304A' },
});
