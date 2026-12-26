import { Group } from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import type { Glyph, Point } from '../types';
import { StillCanvas } from '../ui/StillCanvas';
import { LetterCard } from '../word/LetterCard';
import { WordScene } from '../word/WordScene';
import { SCENE } from '../word/scenes';
import { DOORWAY, LEAF_SHAPES, Shapes } from './DoorDrawings';
import { CARD, CODE, DOOR, LEAF, placeLeft, SURPRISE } from './layout';
import { OPEN_MS } from './useOpening';

const FLY_MS = 700;
const SIZE_ON_CARD = 2;
const AJAR = 0.2; // how wide an open leaf still looks
const BORDER = 5;
const PLACES = [0, 1, 2];

/** A letter of the code, as the child wrote it. */
export type Written = { glyph: Glyph; lines: Point[][] };

/**
 * The magic door with its secret code, over the whole screen. When it opens, the code rises above it
 * and stays to be seen. With reduced motion everything is at its place at once.
 */
export function Door({ code, open }: { code: Written[]; open: boolean }) {
  const way = useSharedValue(0); // 1 is open
  useEffect(() => {
    way.set(withTiming(open ? 1 : 0, { duration: OPEN_MS, easing: Easing.inOut(Easing.quad) }));
  }, [way, open]);
  const turning = useAnimatedStyle(() => ({
    transform: [{ scaleX: 1 - (1 - AJAR) * way.get() }],
  }));
  const rising = useAnimatedStyle(() => ({
    transform: [{ translateY: (CODE.raisedTop - CODE.top) * way.get() }],
  }));
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <StillCanvas style={StyleSheet.absoluteFill}>
        <Shapes shapes={DOORWAY} />
      </StillCanvas>
      <Animated.View style={[styles.leaf, styles.left, turning]}>
        <Leaf />
      </Animated.View>
      <Animated.View style={[styles.leaf, styles.right, turning]}>
        <View style={styles.mirrored}>
          <Leaf />
        </View>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, rising]}>
        {PLACES.map((place) => (
          <View
            key={place}
            style={[
              styles.place,
              { left: placeLeft(place) },
              place === code.length && styles.nextPlace,
            ]}
          >
            <Text style={styles.sign}>{place === code.length ? '?' : ''}</Text>
          </View>
        ))}
        {code.map((written, place) => (
          <CodeLetter key={written.glyph.id} {...written} place={place} open={open} />
        ))}
      </Animated.View>
    </View>
  );
}

const Leaf = () => (
  <StillCanvas style={StyleSheet.absoluteFill}>
    <Group transform={[{ translateX: -LEAF.left }, { translateY: -LEAF.top }]}>
      <Shapes shapes={LEAF_SHAPES} />
    </Group>
  </StillCanvas>
);

/** Flies from the card to its place, where it is lit. All of them turn yellow when the door opens. */
function CodeLetter({ glyph, lines, place, open }: Written & { place: number; open: boolean }) {
  const left = placeLeft(place);
  const from = {
    x: CARD.left + CARD.width / 2 - (left + CODE.size / 2),
    y: CARD.top + CARD.height / 2 - (CODE.top + CODE.size / 2),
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
    <Animated.View style={[styles.place, open ? styles.open : styles.lit, { left }, flying]}>
      <LetterCard
        glyph={glyph}
        ink={lines}
        look={open ? 'yellow' : 'green'}
        size={CODE.size - 2 * BORDER}
        popped={open}
      />
    </Animated.View>
  );
}

/** The scene of a word, or a robot friend. It comes out of the door and grows. */
export function Surprise({ word }: { word: string }) {
  const way = useSharedValue(0); // 1 is in place
  useEffect(() => {
    way.set(withTiming(1, { duration: FLY_MS, easing: Easing.out(Easing.quad) }));
  }, [way]);
  const coming = useAnimatedStyle(() => {
    const rest = 1 - way.get();
    return { transform: [{ translateX: FROM_DOOR * rest }, { scale: 1 - 0.8 * rest }] };
  });
  return (
    <Animated.View style={[styles.surprise, coming]} pointerEvents="none">
      <WordScene word={word} finished />
    </Animated.View>
  );
}
const FROM_DOOR = DOOR.left + DOOR.width / 2 - (SURPRISE.left + SURPRISE.width / 2);

const styles = StyleSheet.create({
  leaf: { position: 'absolute', top: LEAF.top, width: LEAF.width, height: LEAF.height },
  left: { left: LEAF.left, transformOrigin: 'left' },
  right: { left: LEAF.left + LEAF.width, transformOrigin: 'right' },
  mirrored: { flex: 1, transform: [{ scaleX: -1 }] },
  place: {
    position: 'absolute',
    top: CODE.top,
    width: CODE.size,
    height: CODE.size,
    borderWidth: BORDER,
    borderColor: '#34495A',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EAF3EC',
  },
  nextPlace: { backgroundColor: '#FFC533' },
  lit: { backgroundColor: '#1F8A6D' },
  open: { backgroundColor: '#FFC533' },
  sign: { fontFamily: 'Baloo2_700Bold', fontSize: 48, lineHeight: 62, color: '#12304A' },
  surprise: {
    position: 'absolute',
    ...SURPRISE,
    aspectRatio: SCENE.width / SCENE.height,
    borderRadius: 44,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
});
