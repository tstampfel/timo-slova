import { Canvas, Circle, Group } from '@shopify/react-native-skia';
import { useCallback, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import { Easing, useDerivedValue, useSharedValue, withTiming } from 'react-native-reanimated';

import { Cog } from '../count/Cog';
import { useFingers } from '../count/useFingers';
import type { Point } from '../types';
import { useJustOpened } from '../ui/useJustOpened';
import { BORDER, BOX, BRASS, COG_SCALE, cogAt, cogPlaces, MOUTH } from './layout';

export const FLY_MS = 500;

type BoxProps = {
  count: number;
  onTap: (cog: number) => void; // -1 beside the cogs; keep it stable, see useFingers
};

/** The box takes the taps, with every finger. Mount it anew (with a key) for each round. */
export function CogBox({ count, onTap }: BoxProps) {
  const justOpened = useJustOpened();
  const down = useCallback(
    (touch: Point) => {
      if (!justOpened()) onTap(cogAt(touch, count));
    },
    [count, onTap, justOpened],
  );
  const gesture = useFingers(down);
  return (
    <View style={styles.box}>
      <GestureDetector gesture={gesture}>
        <View style={styles.inside} collapsable={false} />
      </GestureDetector>
    </View>
  );
}

type CogsProps = { count: number; given: number[]; glowing: number[] };

/** The cogs lie in the box or fly between it and the mouth. Over the whole screen, without taps. */
export function Cogs({ count, given, glowing }: CogsProps) {
  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      {cogPlaces(count).map((place, i) => (
        <FlyingCog key={i} place={place} eaten={given.includes(i)} glows={glowing.includes(i)} />
      ))}
    </Canvas>
  );
}

type FlyingCogProps = { place: Point; eaten: boolean; glows: boolean };

/** With reduced motion it is in the mouth, or back, at once. */
function FlyingCog({ place, eaten, glows }: FlyingCogProps) {
  const way = useSharedValue(0); // 1 in the mouth
  useEffect(() => {
    way.set(withTiming(eaten ? 1 : 0, { duration: FLY_MS, easing: Easing.inOut(Easing.quad) }));
  }, [eaten, way]);
  const transform = useDerivedValue(() => {
    const t = way.get();
    return [
      { translateX: place.x + (MOUTH.x - place.x) * t },
      { translateY: place.y + (MOUTH.y - place.y) * t },
      { rotate: t * Math.PI },
      { scale: COG_SCALE * (1 - 0.7 * t) },
    ];
  });
  const opacity = useDerivedValue(() => (way.get() < 1 ? 1 : 0));
  return (
    <Group transform={transform} opacity={opacity}>
      {glows && <Circle r={46} color="#F4813D" />}
      <Cog color={glows ? '#FFD94A' : BRASS} />
    </Group>
  );
}

const styles = StyleSheet.create({
  box: {
    position: 'absolute',
    ...BOX,
    borderWidth: BORDER,
    borderRadius: 36,
    borderColor: '#34495A',
    backgroundColor: '#FFF1C4',
  },
  inside: { flex: 1 },
});
