import { Group, Path } from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { inkPath } from '../reward/RewardDrawings';
import type { Glyph, Point } from '../types';
import { StillCanvas } from '../ui/StillCanvas';

const LOOKS = {
  white: { card: '#FFFFFF', ink: '#1F8A6D' },
  green: { card: '#1F8A6D', ink: '#FFFFFF' },
  yellow: { card: '#FFC533', ink: '#12304A' },
};
const PALE = '#BCD6E4';
const line = { style: 'stroke', strokeCap: 'round', strokeJoin: 'round' } as const;

type Props = {
  glyph: Glyph;
  ink?: Point[][]; // the letter as the child wrote it; without it the letter is pale
  look: keyof typeof LOOKS;
  size: number;
  framed?: boolean; // this letter is on the writing card now
  popped: boolean; // pops once each time this becomes true
};

/** One letter of a word. */
export function LetterCard({ glyph, ink, look, size, framed, popped }: Props) {
  const still = useReducedMotion();
  const scale = useSharedValue(1);
  useEffect(() => {
    if (!popped || still) return;
    scale.set(withSequence(withTiming(1.25, { duration: 150 }), withTiming(1, { duration: 300 })));
  }, [popped, still, scale]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  const { card, ink: color } = LOOKS[look];
  const box = { x: size * 0.2, y: size * 0.2, width: size * 0.6, height: size * 0.6 };
  const shape = { width: size, height: size, borderRadius: size / 4, backgroundColor: card };
  return (
    <Animated.View style={[shape, framed && styles.framed, pop]}>
      <StillCanvas style={{ width: size, height: size }} pointerEvents="none">
        {ink ? (
          <Path
            path={ink.map((one) => inkPath(one, box)).join(' ')}
            {...line}
            strokeWidth={box.width * 0.13}
            color={color}
          />
        ) : (
          <Group
            transform={[{ translateX: box.x }, { translateY: box.y }, { scale: box.width / 100 }]}
          >
            {glyph.strokes.map(({ path }) => (
              <Path key={path} path={path} {...line} strokeWidth={18} color={PALE} />
            ))}
          </Group>
        )}
      </StillCanvas>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  framed: { outlineWidth: 6, outlineColor: '#FFC533', outlineStyle: 'solid' },
});
