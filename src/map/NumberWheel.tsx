import { Canvas, Group, Path } from '@shopify/react-native-skia';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { NumberStatus } from './numbersMap';

export const WHEEL_SIZE = 160;

/** Twelve teeth around 0, 0. */
const WHEEL =
  'M59.2 -10 L73.7 -7 V7 L59.2 10 L56.2 20.9 L67.3 30.8 L60.3 42.9 L46.2 38.2 L38.2 46.2 L42.9 60.3 L30.8 67.3 L20.9 56.2 L10 59.2 L7 73.7 H-7 L-10 59.2 L-20.9 56.2 L-30.8 67.3 L-42.9 60.3 L-38.2 46.2 L-46.2 38.2 L-60.3 42.9 L-67.3 30.8 L-56.2 20.9 L-59.2 10 L-73.7 7 V-7 L-59.2 -10 L-56.2 -20.9 L-67.3 -30.8 L-60.3 -42.9 L-46.2 -38.2 L-38.2 -46.2 L-42.9 -60.3 L-30.8 -67.3 L-20.9 -56.2 L-10 -59.2 L-7 -73.7 H7 L10 -59.2 L20.9 -56.2 L30.8 -67.3 L42.9 -60.3 L38.2 -46.2 L46.2 -38.2 L60.3 -42.9 L67.3 -30.8 L56.2 -20.9 Z';

const COLORS: Record<NumberStatus, { wheel: string; number: string }> = {
  done: { wheel: '#1F8A6D', number: '#FFFFFF' },
  next: { wheel: '#FFC533', number: '#12304A' },
  later: { wheel: '#D3DEE4', number: '#4A6070' },
};

type Props = { value: number; status: NumberStatus; x: number; y: number; onOpen: () => void };

/** A number on its cog wheel, with the top left corner at x, y. A later one is only a picture. */
export function NumberWheel({ value, status, x, y, onOpen }: Props) {
  const place = [styles.place, { left: x, top: y }];
  const label = `Broj ${value}`;
  const { wheel, number } = COLORS[status];
  const picture = (
    <>
      <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
        <Group transform={[{ translateX: WHEEL_SIZE / 2 }, { translateY: WHEEL_SIZE / 2 }]}>
          <Path path={WHEEL} color={wheel} />
          <Path path={WHEEL} color="#34495A" style="stroke" strokeWidth={5} strokeJoin="round" />
        </Group>
      </Canvas>
      <Text style={[styles.number, { color: number }]}>{value}</Text>
    </>
  );

  if (status === 'later') {
    return (
      <View accessible accessibilityLabel={label} style={place}>
        {picture}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onOpen}
      style={({ pressed }) => [place, pressed && styles.pressed]}
    >
      {picture}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  place: {
    position: 'absolute',
    width: WHEEL_SIZE,
    height: WHEEL_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { transform: [{ scale: 0.96 }] },
  number: { fontFamily: 'Baloo2_700Bold', fontSize: 72, lineHeight: 92 },
});
