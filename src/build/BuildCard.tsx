import { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { pathToPoints } from '../strokes/path';
import type { Glyph } from '../types';
import { LetterCard } from '../word/LetterCard';
import { CARDS_TOP, PLACES_TOP, SIZE } from './layout';

export const FLY_MS = 500;

/** A letter as Timo writes it, for the cards that show the ink of the child elsewhere. */
export const modelInk = ({ strokes }: Glyph) => strokes.map(({ path }) => pathToPoints(path));

type Props = {
  glyph: Glyph;
  left: number;
  place?: number; // the left edge of its place in the word, when it is there
  glows: boolean;
  shake?: unknown; // it shakes once for each new value
  onTap: () => void;
};

/** A letter to tap. With reduced motion it does not shake, and is in its place at once. */
export function BuildCard({ glyph, left, place, glows, shake, onTap }: Props) {
  const still = useReducedMotion();
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const move = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { translateY: y.get() }],
  }));

  useEffect(() => {
    if (place === undefined) return;
    const to = (end: number) =>
      still ? end : withTiming(end, { duration: FLY_MS, easing: Easing.inOut(Easing.quad) });
    x.set(to(place - left)); // also ends a shake
    y.set(to(PLACES_TOP - CARDS_TOP));
  }, [place, left, still, x, y]);

  useEffect(() => {
    if (!shake || still) return;
    const to = (aside: number) => withTiming(aside, { duration: 80 });
    x.set(withSequence(to(-14), to(14), to(-10), to(10), to(0)));
  }, [shake, still, x]);

  const placed = place !== undefined;
  return (
    <Animated.View style={[styles.card, { left }, placed && styles.above, move]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Slovo ${glyph.id}`}
        accessibilityState={{ disabled: placed }}
        onPress={onTap}
        style={[styles.shape, glows && styles.glowing]}
      >
        <LetterCard
          glyph={glyph}
          ink={modelInk(glyph)}
          look={placed ? 'green' : 'white'}
          size={SIZE}
          popped={false}
        />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { position: 'absolute', top: CARDS_TOP },
  above: { zIndex: 1 }, // it flies over the others
  shape: { borderRadius: SIZE / 4 },
  glowing: { outlineWidth: 8, outlineColor: '#FFC533', outlineStyle: 'solid' },
});
