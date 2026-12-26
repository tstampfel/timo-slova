import { Path } from '@shopify/react-native-skia';
import { type ReactNode, useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { StillCanvas } from '../ui/StillCanvas';
import { POP_PEAK, PULSE_PEAK, type Star } from './layout';

/** One small bounce of 300 ms each time `on` becomes true. */
export function Bounce({ on, children }: { on: boolean; children: ReactNode }) {
  const still = useReducedMotion();
  const scale = useSharedValue(1);
  useEffect(() => {
    if (!on || still) return;
    scale.set(withSequence(withTiming(1.2, { duration: 150 }), withTiming(1, { duration: 150 })));
  }, [on, still, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

const POP_MS = 550; // the step 'pop' of useShow

type PopProps = {
  fresh: boolean; // pops up when it appears; without it, it is there at once
  size?: number;
  peak?: number; // the biggest size on the way
  stars?: Star[];
  children: ReactNode;
};

/** Pops up in 550 ms and then pulses gently: the next letter or number, and "Kreni!". */
export function Pop({ fresh, size = 1, peak = POP_PEAK, stars, children }: PopProps) {
  const still = useReducedMotion();
  // Only when it appears. `fresh` can end later, on the next visit, and the pulse must go on then:
  // started again, it would swing from the size of that moment.
  const [pops] = useState(fresh && !still);
  const pop = useSharedValue(pops ? 0 : 1);
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (still) return;
    if (pops) {
      pop.set(
        withSequence(
          withTiming(peak, { duration: 350 }),
          withTiming(1, { duration: POP_MS - 350 }),
        ),
      );
    }
    const beat = withTiming(PULSE_PEAK, { duration: 550, easing: Easing.inOut(Easing.quad) });
    pulse.set(withDelay(pops ? POP_MS : 0, withRepeat(beat, -1, true)));
  }, [still, pops, peak, pop, pulse]);
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: size * pop.get() * pulse.get() }],
  }));
  return (
    <Animated.View style={[styles.pop, style]}>
      {stars && <Stars stars={stars} />}
      {children}
    </Animated.View>
  );
}

const STARS_SIZE = 240;
/** On a grid with 0, 0 in the middle, reaching about 28 to each side. From docs/design/Put.dc.html. */
const STAR = 'M0 -22l8 18 20 2-15 13 5 20-18-11-18 11 5-20-15-13 20-2z';

function Stars({ stars }: { stars: Star[] }) {
  return (
    <StillCanvas style={styles.stars} pointerEvents="none">
      {stars.map(({ x, y, reach }) => (
        <Path
          key={x}
          path={STAR}
          color="#FFC533"
          transform={[
            { translateX: STARS_SIZE / 2 + x },
            { translateY: STARS_SIZE / 2 + y },
            { scale: reach / 28 },
          ]}
        />
      ))}
    </StillCanvas>
  );
}

const styles = StyleSheet.create({
  pop: { alignItems: 'center', justifyContent: 'center' },
  stars: { position: 'absolute', width: STARS_SIZE, height: STARS_SIZE },
});
