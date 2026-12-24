import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { Timo } from '../timo/Timo';
import type { LettersMap } from './lettersMap';

/** Middle points of the letters on the path of Scenery. A world with fewer letters uses the first ones. */
const SPOTS = [
  { x: 330, y: 560 },
  { x: 480, y: 470 },
  { x: 645, y: 560 },
  { x: 820, y: 476 },
  { x: 980, y: 528 },
];

type LetterPathProps = { map: LettersMap; onStart: () => void };

/** The letters of the shown world. Only the next one, with Timo above it, can be tapped. */
export function LetterPath({ map, onStart }: LetterPathProps) {
  const [next] = map.session;

  return map.world.letters.map((letter, i) => {
    const { x, y } = SPOTS[i];
    if (letter === next) return <NextLetter key={letter} {...{ letter, x, y, onStart }} />;
    const done = map.done.includes(letter);
    return (
      <View
        key={letter}
        style={[styles.circle, done && styles.done, { left: x - 52, top: y - 52 }]}
      >
        <Text style={[styles.letter, done && styles.doneLetter]}>{letter}</Text>
      </View>
    );
  });
}

type NextLetterProps = { letter: string; x: number; y: number; onStart: () => void };

function NextLetter({ letter, x, y, onStart }: NextLetterProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Slovo ${letter}`}
      onPress={onStart}
      style={({ pressed }) => [
        styles.next,
        { left: x - 78, top: y - 270 },
        pressed && styles.pressed,
      ]}
    >
      <BobbingTimo letter={letter} />
      <View style={[styles.circle, styles.nextCircle]}>
        <Text style={[styles.letter, styles.nextLetter]}>{letter}</Text>
      </View>
    </Pressable>
  );
}

function BobbingTimo({ letter }: { letter: string }) {
  const y = useSharedValue(0);
  const bob = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));

  useEffect(() => {
    y.set(
      withRepeat(withTiming(-8, { duration: 1800, easing: Easing.inOut(Easing.quad) }), -1, true),
    );
  }, [y]);

  return (
    <Animated.View style={bob} pointerEvents="none">
      <Timo mood="cheer" letter={letter} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  circle: {
    position: 'absolute',
    width: 104,
    height: 104,
    borderWidth: 8,
    borderColor: '#FFFFFF',
    borderRadius: 52,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#D9ECF5',
  },
  letter: { fontFamily: 'Baloo2_700Bold', fontSize: 58, lineHeight: 74, color: '#4A6B80' },
  done: { backgroundColor: '#1F8A6D' },
  doneLetter: { color: '#FFFFFF' },
  // From the top of Timo to the bottom of the letter, so a tap on either one counts.
  next: { position: 'absolute', width: 156, height: 336 },
  pressed: { transform: [{ scale: 0.96 }] },
  nextCircle: {
    left: 12,
    bottom: 0,
    width: 132,
    height: 132,
    borderRadius: 66,
    backgroundColor: '#FFC533',
  },
  nextLetter: { fontSize: 72, lineHeight: 92, color: '#12304A' },
});
