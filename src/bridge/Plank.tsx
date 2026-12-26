import { useEffect } from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { CARD, PLANK, plankLeft } from './layout';

const FLY_MS = 700;
const SIZE_ON_CARD = 2;

type Props = { letter: string; place: number; lit: boolean };

/** A plank with its letter. It flies from the writing card to its place in the bridge. */
export function Plank({ letter, place, lit }: Props) {
  const left = plankLeft(place);
  const from = {
    x: CARD.left + CARD.width / 2 - (left + PLANK.width / 2),
    y: CARD.top + CARD.height / 2 - (PLANK.top + PLANK.height / 2),
  };
  const way = useSharedValue(0); // 1 is in place
  useEffect(() => {
    way.set(withTiming(1, { duration: FLY_MS }));
  }, [way]);
  const flying = useAnimatedStyle(() => {
    const rest = 1 - way.get();
    return {
      transform: [
        { translateX: from.x * rest },
        { translateY: from.y * rest },
        { scale: 1 + (SIZE_ON_CARD - 1) * rest },
      ],
    };
  });
  return (
    <Animated.View style={[styles.plank, { left }, lit && styles.lit, flying]} pointerEvents="none">
      <Text style={[styles.letter, lit && styles.litLetter]}>{letter}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  plank: {
    position: 'absolute',
    ...PLANK,
    borderWidth: 5,
    borderColor: '#34495A',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#C98A4B',
  },
  lit: { backgroundColor: '#FFC533' },
  letter: { fontFamily: 'Baloo2_700Bold', fontSize: 36, lineHeight: 46, color: '#FFFFFF' },
  litLetter: { color: '#12304A' },
});
