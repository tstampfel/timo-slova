import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { FoodPicture } from './FoodPicture';
import { CARD, MOUTH, type PLACES } from './layout';
import { FLY_MS } from './motion';

type Props = {
  word: string;
  place: (typeof PLACES)[number];
  glows: boolean;
  eaten: boolean; // it flies into the mouth
  shake?: unknown; // it shakes once for each new value
  onTap: () => void;
};

/** A picture to tap. With reduced motion it does not shake, and the eaten one is gone at once. */
export function FoodCard({ word, place, glows, eaten, shake, onTap }: Props) {
  const still = useReducedMotion();
  const flown = useSharedValue(0); // 1 in the mouth
  const aside = useSharedValue(0);
  const toMouth = {
    x: MOUTH.x - place.left - CARD.width / 2,
    y: MOUTH.y - place.top - CARD.height / 2,
  };
  const move = useAnimatedStyle(() => {
    const t = flown.get();
    return {
      opacity: t < 1 ? 1 : 0,
      transform: [
        { translateX: aside.get() + toMouth.x * t },
        { translateY: toMouth.y * t },
        { scale: 1 - 0.85 * t },
      ],
    };
  });

  useEffect(() => {
    if (!eaten) return;
    flown.set(still ? 1 : withTiming(1, { duration: FLY_MS, easing: Easing.inOut(Easing.quad) }));
  }, [eaten, still, flown]);

  useEffect(() => {
    if (!shake || still) return;
    const to = (x: number) => withTiming(x, { duration: 80 });
    aside.set(withSequence(to(-14), to(14), to(-10), to(10), to(0)));
  }, [shake, still, aside]);

  return (
    <Animated.View style={[styles.place, place, move]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={word}
        onPress={onTap}
        style={[styles.card, glows && styles.glowing]}
      >
        <View style={styles.picture}>
          <FoodPicture word={word} width={238} height={194} />
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute' },
  card: {
    ...CARD,
    borderRadius: 32,
    borderWidth: 6,
    borderColor: '#34495A',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  picture: { borderRadius: 18, overflow: 'hidden' },
  glowing: { outlineWidth: 12, outlineColor: '#FFC533', outlineStyle: 'solid' },
});
