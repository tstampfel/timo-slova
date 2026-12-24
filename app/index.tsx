import { Canvas, Circle } from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Easing, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

export default function StartScreen() {
  const cx = useSharedValue(30);

  useEffect(() => {
    cx.set(
      withRepeat(withTiming(270, { duration: 1500, easing: Easing.inOut(Easing.quad) }), -1, true),
    );
  }, [cx]);

  return (
    <View style={styles.screen}>
      <Text style={styles.title}>Bok, ja sam Timo!</Text>
      <Canvas style={styles.canvas}>
        <Circle cx={cx} cy={30} r={24} color="#E5533D" />
      </Canvas>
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
  title: { fontFamily: 'Baloo2_700Bold', fontSize: 64, color: '#12304A' },
  canvas: { width: 300, height: 60 },
});
