import { useEffect } from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import type { Point } from '../types';

type Props = {
  number: number;
  at: Point;
  look: 'reached' | 'next' | 'later';
  pulses: number; // it pulses whenever this goes up
};

export function Dot({ number, at, look, pulses }: Props) {
  const scale = useSharedValue(1);
  const pulse = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  useEffect(() => {
    if (pulses === 0) return;
    const once = withSequence(withTiming(1.3, { duration: 200 }), withTiming(1, { duration: 200 }));
    scale.set(withRepeat(once, 2));
  }, [pulses, scale]);

  const size = 2 * (look === 'next' ? NEXT : RADIUS) + BORDER;
  const place = {
    left: at.x - size / 2,
    top: at.y - size / 2,
    width: size,
    height: size,
    borderRadius: size / 2,
  };
  return (
    <Animated.View style={[styles.dot, styles[look], place, pulse]}>
      <Text style={[styles.number, look === 'reached' && styles.onGreen]}>{number}</Text>
    </Animated.View>
  );
}

// As in the mock, where half of the border lies outside the circle.
const RADIUS = 24;
const NEXT = 30;
const BORDER = 5;

/** From the centre of the next dot to its drawn edge. */
export const NEXT_EDGE = NEXT + BORDER / 2;

const styles = StyleSheet.create({
  dot: {
    position: 'absolute',
    borderWidth: BORDER,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reached: { backgroundColor: '#1F8A6D' },
  next: { backgroundColor: '#FFC533' },
  later: { backgroundColor: '#D9ECF5' },
  number: { fontFamily: 'Baloo2_700Bold', fontSize: 28, lineHeight: 37, color: '#12304A' },
  onGreen: { color: '#FFFFFF' },
});
