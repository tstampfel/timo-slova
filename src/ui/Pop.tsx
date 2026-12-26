import { type ReactNode, useEffect } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

type Props = {
  peak?: number; // the biggest size on the way
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/** Something new pops in once when it is mounted. With reduced motion it is simply there. */
export function Pop({ peak = 1.1, style, children }: Props) {
  const scale = useSharedValue(0);
  const popping = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  useEffect(() => {
    scale.set(withSequence(withTiming(peak, { duration: 300 }), withTiming(1, { duration: 150 })));
  }, [scale, peak]);
  return <Animated.View style={[style, popping]}>{children}</Animated.View>;
}
