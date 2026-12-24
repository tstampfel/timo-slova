import { type ComponentProps, useEffect } from 'react';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { Timo } from './Timo';

/** Timo moving slowly up and down. Touches go through him to whatever is around or below. */
export function BobbingTimo(props: ComponentProps<typeof Timo>) {
  const y = useSharedValue(0);
  const bob = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));

  useEffect(() => {
    y.set(
      withRepeat(withTiming(-8, { duration: 1800, easing: Easing.inOut(Easing.quad) }), -1, true),
    );
  }, [y]);

  return (
    <Animated.View style={bob} pointerEvents="none">
      <Timo {...props} />
    </Animated.View>
  );
}
