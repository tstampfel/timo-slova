import { type ReactNode, useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

/** Beats gently while it waits for a tap. With reduced motion it stands still. Fills its parent. */
export function Beating({ on, children }: { on: boolean; children: ReactNode }) {
  const still = useReducedMotion();
  const scale = useSharedValue(1);
  const beating = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  useEffect(() => {
    if (!on || still) return;
    scale.set(withRepeat(withTiming(1.05, { duration: 600 }), -1, true));
    return () => {
      cancelAnimation(scale);
      scale.set(1);
    };
  }, [scale, on, still]);
  return <Animated.View style={[styles.fill, beating]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
