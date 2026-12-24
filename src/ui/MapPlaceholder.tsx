import { Canvas, Group, Path } from '@shopify/react-native-skia';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Hills } from './Hills';

/** Stands in for a section's map until the map is built. */
export function MapPlaceholder({ text }: { text: string }) {
  const router = useRouter();

  return (
    <View style={styles.screen}>
      <Hills />
      <Text style={styles.text}>{text}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Natrag na početak"
        onPress={() => router.dismissTo('/')}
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
