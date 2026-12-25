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

import { pathToPoints } from '../strokes/path';
import { inkPath } from '../reward/RewardDrawings';
import { scaleToFit } from '../strokes/shrink';
import type { Glyph, Point } from '../types';
import { StillCanvas } from '../ui/StillCanvas';

const LOOKS = {
  white: { card: '#FFFFFF', ink: '#1F8A6D' },
  green: { card: '#1F8A6D', ink: '#FFFFFF' },
  yellow: { card: '#FFC533', ink: '#12304A' },
};
const PALE = '#BCD6E4';
const BOX = 0.6; // the writing box, of the size of the card
const WIDEST = 114; // NJ, in units of the writing box. A wider letter gets a smaller box.
const CORNER = 0.25; // of the size of the card
const INK_WIDTH = 13; // in units of the writing box
const MIDDLE = { x: 50, y: 50 };
const line = { style: 'stroke', strokeCap: 'round', strokeJoin: 'round' } as const;

function widthOf({ strokes }: Glyph): number {
  const xs = strokes.flatMap(({ path }) => pathToPoints(path)).map(({ x }) => x);
  return Math.max(...xs) - Math.min(...xs);
}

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
  const part = BOX * Math.min(1, WIDEST / widthOf(glyph));
  const edge = (size * (1 - part)) / 2;
  const box = { x: edge, y: edge, width: size * part, height: size * part };
  const shape = {
    width: size,
    height: size,
    borderRadius: size * CORNER,
    backgroundColor: card,
  };
  return (
    <Animated.View style={[shape, framed && styles.framed, pop]}>
      <StillCanvas style={{ width: size, height: size }} pointerEvents="none">
        {ink ? (
          <Path
            path={onCard(ink)
              .map((one) => inkPath(one, box))
              .join(' ')}
            {...line}
            strokeWidth={(box.width * INK_WIDTH) / 100}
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

/**
 * A letter that was written far to the side, or big, is made smaller as a whole around the middle of
 * the card until it is on the card with its width, also in the round corners. In units.
 */
function onCard(ink: Point[][]): Point[][] {
  const side = 100 / BOX;
  const flat = side / 2 - side * CORNER; // from the middle to where a corner begins
  const reach = side * CORNER - INK_WIDTH / 2;
  const scale = scaleToFit(
    ink.flat(),
    MIDDLE,
    (x, y) => Math.hypot(Math.max(Math.abs(x) - flat, 0), Math.max(Math.abs(y) - flat, 0)) <= reach,
  );
  if (scale === 1) return ink;
  return ink.map((line) =>
    line.map(({ x, y }) => ({
      x: MIDDLE.x + (x - MIDDLE.x) * scale,
      y: MIDDLE.y + (y - MIDDLE.y) * scale,
    })),
  );
}

const styles = StyleSheet.create({
  framed: { outlineWidth: 6, outlineColor: '#FFC533', outlineStyle: 'solid' },
});
