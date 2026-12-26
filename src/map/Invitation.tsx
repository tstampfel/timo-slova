import { useEffect } from 'react';
import { Pressable, type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { BobbingTimo } from '../timo/BobbingTimo';
import type { Point } from '../types';
import { START, START_PEAK } from './layout';
import { Pop } from './Moves';

// Timo, his bubble and "Kreni!" on both maps. Sizes from docs/design/Put.dc.html.

const HOP_MS = 400; // the step 'hop' of useShow
const HOP_HEIGHT = 90;

type TimoProps = {
  at: Point; // his top left corner
  from?: Point; // where he comes from when he appears
  width: number;
  letter: string;
  hops: boolean; // hops once each time this becomes true, to `at` if that changes with it
  waving: boolean;
  onPress: () => void;
};

export function MapTimo({ at: { x, y }, from, width, letter, hops, waving, onPress }: TimoProps) {
  const still = useReducedMotion();
  const left = useSharedValue(from?.x ?? x);
  const top = useSharedValue(from?.y ?? y);
  const lift = useSharedValue(0);
  const tilt = useSharedValue(0);

  useEffect(() => {
    left.set(withTiming(x, { duration: HOP_MS }));
    top.set(withTiming(y, { duration: HOP_MS }));
  }, [x, y, left, top]);
  useEffect(() => {
    if (!hops || still) return;
    const half = { duration: HOP_MS / 2 };
    lift.set(
      withSequence(
        withTiming(-HOP_HEIGHT, { ...half, easing: Easing.out(Easing.quad) }),
        withTiming(0, { ...half, easing: Easing.in(Easing.quad) }),
      ),
    );
  }, [hops, still, lift]);
  useEffect(() => {
    if (!waving || still) return;
    const swing = withSequence(withTiming(7, { duration: 180 }), withTiming(-7, { duration: 180 }));
    tilt.set(withSequence(withRepeat(swing, 3), withTiming(0, { duration: 180 })));
  }, [waving, still, tilt]);

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: left.get() },
      { translateY: top.get() + lift.get() },
      { rotate: `${tilt.get()}deg` },
    ],
  }));
  return (
    <Animated.View style={[styles.timo, { width }, style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Timo"
        onPress={onPress}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <BobbingTimo mood={waving ? 'cheer' : 'show'} letter={letter} />
      </Pressable>
    </Animated.View>
  );
}

/** Each sentence starts on a new line, and a long one is broken evenly, so no word stands alone. */
export function Bubble({ text, style }: { text: string; style: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.bubble, style]} pointerEvents="none">
      <Text style={styles.bubbleText} textBreakStrategy="balanced">
        {text.replaceAll('! ', '!\n')}
      </Text>
    </View>
  );
}

/** "Kreni!" starts the session. `fresh`: it pops up. */
export function StartButton(props: {
  fresh: boolean;
  onPress: () => void;
  style: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.start, props.style]}>
      <Pop fresh={props.fresh} peak={START_PEAK}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kreni!"
          onPress={props.onPress}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        >
          <Text style={styles.buttonText}>Kreni!</Text>
          <View style={styles.play} />
        </Pressable>
      </Pop>
    </View>
  );
}

const styles = StyleSheet.create({
  // His raised claws reach past this box, so nothing here may clip.
  timo: { position: 'absolute', left: 0, top: 0 },
  pressed: { transform: [{ scale: 0.96 }] },
  bubble: {
    position: 'absolute',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
  },
  bubbleText: {
    fontFamily: 'Baloo2_700Bold',
    fontSize: 34,
    lineHeight: 42,
    textAlign: 'center',
    color: '#12304A',
  },
  start: { position: 'absolute', width: START.width, height: START.height },
  button: {
    width: START.width,
    height: START.height,
    borderRadius: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    backgroundColor: '#F0563F',
  },
  buttonText: { fontFamily: 'Baloo2_700Bold', fontSize: 48, lineHeight: 64, color: '#FFFFFF' },
  // A triangle from borders: a Skia canvas shows its drawing a moment after the text beside it.
  play: {
    borderLeftWidth: 24,
    borderTopWidth: 15,
    borderBottomWidth: 15,
    borderLeftColor: '#FFFFFF',
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
  },
});
