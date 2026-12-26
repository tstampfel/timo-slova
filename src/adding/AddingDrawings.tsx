import { Canvas, Circle, Group, Path, RoundedRect } from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { Cog } from '../count/Cog';
import { resultOf, type Sum } from '../engine/adding';
import type { Point } from '../types';
import { StillCanvas } from '../ui/StillCanvas';
import { BODY, type CogPlace, cogRow, FUNNEL, heap, pile, RIM, SPOUT } from './layout';
import type { Side } from './play';

const LINE = '#34495A';
const COLORS = { first: '#FFC533', second: '#7FE3D0' };
const NOT_COUNTED = '#D3DEE4';
const FALL_MS = 550; // less than Timo needs for a number
const OUT_EVERY_MS = 90;
const OUT_MS = 350;

const outline = {
  color: LINE,
  style: 'stroke',
  strokeWidth: 5,
  strokeJoin: 'round',
  strokeCap: 'round',
} as const;

const MIDDLE = FUNNEL.width / 2;
const BOTTOM = FUNNEL.height;
const CONE = `M${MIDDLE - 140} ${RIM}H${MIDDLE + 140}L${MIDDLE + 80} ${BOTTOM}H${MIDDLE - 80}Z`;
const IN_FUNNEL = { x: MIDDLE, y: RIM + 60 }; // hidden behind it

type FunnelProps = {
  side: Side;
  value: number;
  inside: number; // cogs that have fallen or fall now
  onTap?: () => void; // the funnel waits for the child, and beats
};

/** A funnel with its number and its cogs. Mount it anew (with a key) for another sum. */
export function Funnel({ side, value, inside, onTap }: FunnelProps) {
  const waiting = onTap !== undefined;
  const still = useReducedMotion();
  const scale = useSharedValue(1);
  const beating = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  useEffect(() => {
    if (!waiting || still) return;
    scale.set(withRepeat(withTiming(1.05, { duration: 600 }), -1, true));
    return () => {
      cancelAnimation(scale);
      scale.set(1);
    };
  }, [scale, waiting, still]);

  return (
    <Animated.View style={[styles.fill, beating]}>
      <Pressable
        accessible={waiting}
        accessibilityRole={waiting ? 'button' : undefined}
        accessibilityLabel={waiting ? `Ubaci kotačiće: ${value}` : undefined}
        disabled={!waiting}
        onPress={onTap}
        style={styles.fill}
      >
        <Canvas style={styles.layer} pointerEvents="none">
          {heap(value).map((place, i) => (
            // The upper ones fall first.
            <MovingCog
              key={i}
              color={COLORS[side]}
              from={place}
              to={IN_FUNNEL}
              scale={place.scale}
              moved={i >= value - inside}
              ms={FALL_MS}
            />
          ))}
        </Canvas>
        <StillCanvas style={styles.layer} pointerEvents="none">
          <Path path={CONE} color="#8FA6B5" />
          <Path path={CONE} {...outline} />
        </StillCanvas>
        <View style={styles.number} pointerEvents="none">
          <Text style={styles.numberText}>{value}</Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

type MovingCogProps = {
  color: string;
  from: Point;
  to: Point;
  scale: number;
  moved: boolean; // on its way to `to`, or there
  ms: number;
  wait?: number;
};

/** With reduced motion it is at its new place at once. */
function MovingCog({ color, from, to, scale, moved, ms, wait = 0 }: MovingCogProps) {
  const way = useSharedValue(0);
  useEffect(() => {
    if (moved) way.set(withDelay(wait, withTiming(1, { duration: ms })));
  }, [moved, way, ms, wait]);
  const transform = useDerivedValue(() => [
    { translateX: from.x + (to.x - from.x) * way.get() },
    { translateY: from.y + (to.y - from.y) * way.get() },
    { rotate: way.get() * Math.PI },
    { scale },
  ]);
  return (
    <Group transform={transform}>
      <Cog color={color} />
    </Group>
  );
}

/** The colour of each cog of the sum, so that the two groups are still seen. */
const colorAt = (i: number, { first }: Sum) => (i < first ? COLORS.first : COLORS.second);

/** All cogs of the sum in a row. Only the first `lit` have their colour, without it all of them. */
export function CogRow({ sum, lit = resultOf(sum) }: { sum: Sum; lit?: number }) {
  return (
    <StillCanvas style={styles.fill}>
      {cogRow(resultOf(sum)).map((place, i) => (
        <Placed key={i} {...place}>
          <Cog color={i < lit ? colorAt(i, sum) : NOT_COUNTED} />
        </Placed>
      ))}
    </StillCanvas>
  );
}

function Placed({ x, y, scale, children }: CogPlace & { children: React.ReactNode }) {
  return <Group transform={[{ translateX: x }, { translateY: y }, { scale }]}>{children}</Group>;
}

/** The cogs that the machine gives out, one after the other. */
export function Pile({ sum }: { sum: Sum }) {
  return (
    <Canvas style={styles.fill}>
      {pile(resultOf(sum)).map((place, i) => (
        <MovingCog
          key={i}
          color={colorAt(i, sum)}
          from={SPOUT}
          to={place}
          scale={place.scale}
          moved
          ms={OUT_MS}
          wait={i * OUT_EVERY_MS}
        />
      ))}
    </Canvas>
  );
}

const BOLTS = [
  { x: 16, y: 16 },
  { x: BODY.width - 16, y: 16 },
  { x: 16, y: BODY.height - 16 },
  { x: BODY.width - 16, y: BODY.height - 16 },
];

/** The red body, without the card. */
export function Machine() {
  const body = { x: 3, y: 3, width: BODY.width - 6, height: BODY.height - 6, r: 36 };
  return (
    <StillCanvas style={styles.layer} pointerEvents="none">
      <RoundedRect {...body} color="#E5533D" />
      <RoundedRect {...body} {...outline} />
      {BOLTS.map(({ x, y }) => (
        <Group key={`${x} ${y}`}>
          <Circle cx={x} cy={y} r={7} color="#FFC533" />
          <Circle cx={x} cy={y} r={7} {...outline} strokeWidth={3} />
        </Group>
      ))}
    </StillCanvas>
  );
}

/** Closes the card until all cogs are in the machine. */
export const Shutter = () => (
  <View style={styles.shutter}>
    {[0, 1, 2, 3, 4, 5].map((slat) => (
      <View key={slat} style={styles.slat} />
    ))}
  </View>
);

const styles = StyleSheet.create({
  fill: { flex: 1 },
  layer: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 },
  number: { position: 'absolute', top: RIM + 24, left: 0, right: 0, alignItems: 'center' },
  numberText: { fontFamily: 'Baloo2_700Bold', fontSize: 72, lineHeight: 96, color: '#12304A' },
  shutter: { flex: 1, backgroundColor: '#8FA6B5' },
  slat: { flex: 1, borderBottomWidth: 5, borderColor: LINE },
});
