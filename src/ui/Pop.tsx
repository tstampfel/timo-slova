import { type ReactNode, useEffect } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

/** Something new pops in when it is mounted. With reduced motion it is simply there. */
export function Pop({ style, children }: { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const scale = useSharedValue(0);
  const popping = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  useEffect(() => {
    scale.set(withSequence(withTiming(1.1, { duration: 300 }), withTiming(1, { duration: 150 })));
  }, [scale]);
  return <Animated.View style={[style, popping]}>{children}</Animated.View>;
}
