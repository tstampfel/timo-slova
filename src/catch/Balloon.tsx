import { Path } from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { StillCanvas } from '../ui/StillCanvas';
import { FLOAT, PLACES, SIZE } from './layout';

type Props = {
  letter: string;
  place: (typeof PLACES)[number];
  glows: boolean;
  wobble?: unknown; // it wobbles once for each new value
  onTap: () => void;
};

/** One balloon with its string. It floats up and down; with reduced motion it stands still. */
export function Balloon({ letter, place, glows, wobble, onTap }: Props) {
  const { x: left, y: top, color, ms } = place;
  const still = useReducedMotion();
  const up = useSharedValue(0);
  const aside = useSharedValue(0);
  const move = useAnimatedStyle(() => ({
    transform: [{ translateX: aside.get() }, { translateY: up.get() }],
  }));

  useEffect(() => {
    if (still) return;
    const oneWay = { duration: ms / 2, easing: Easing.inOut(Easing.quad) };
    up.set(withRepeat(withTiming(-FLOAT, oneWay), -1, true));
  }, [still, up, ms]);

  useEffect(() => {
    if (!wobble || still) return;
    const to = (x: number) => withTiming(x, { duration: 80 });
    aside.set(withSequence(to(-12), to(12), to(-8), to(8), to(0)));
  }, [wobble, still, aside]);

  return (
    <Animated.View style={[styles.place, { left, top }, move]}>
      <StillCanvas style={styles.string} pointerEvents="none">
        <Path path={STRING} style="stroke" strokeWidth={4} color="#34495A" />
      </StillCanvas>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Balon ${letter}`}
        onPress={onTap}
        style={[styles.balloon, { backgroundColor: color }, glows && styles.glowing]}
      >
        <Text style={styles.letter}>{letter}</Text>
      </Pressable>
    </Animated.View>
  );
}

const STRING = 'M16 0q14 40 -4 78t2 50';

const styles = StyleSheet.create({
  place: { position: 'absolute', width: SIZE, height: SIZE },
  string: { position: 'absolute', left: SIZE / 2 - 16, top: SIZE, width: 36, height: 130 },
  balloon: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    borderWidth: 6,
    borderColor: '#34495A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  glowing: { outlineWidth: 12, outlineColor: '#FFE88A', outlineStyle: 'solid' },
  letter: { fontFamily: 'Baloo2_700Bold', fontSize: 79, lineHeight: 100, color: '#12304A' },
});
