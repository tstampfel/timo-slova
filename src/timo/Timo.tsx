import { Baloo2_800ExtraBold } from '@expo-google-fonts/baloo-2/800ExtraBold';
import { Canvas, Group, useFont, type SkSize } from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  useDerivedValue,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
} from 'react-native-reanimated';

import type { Mood } from '../types';
import { BOX, OVERHANG, POSES } from './poses';
import { Robot } from './Robot';

const BLINK_EVERY_MS = 3600;
const BLINK_MS = 140;
/** Whole turns for every cog, so starting again from 0 is not visible. */
const FULL_TURN = 1440;

type TimoProps = { mood: Mood; letter: string };

/**
 * Fills the width of its parent and keeps the design's 240:300 shape.
 * Raised claws draw a little past the sides, so the parent must not clip them.
 */
export function Timo({ mood, letter }: TimoProps) {
  const font = useFont(Baloo2_800ExtraBold, 40);
  const size = useSharedValue<SkSize>({ width: 0, height: 0 });
  const fit = useDerivedValue(() => [
    { scale: size.get().width / (BOX.width + 2 * OVERHANG) },
    { translateX: OVERHANG },
  ]);

  const { cogSpeed } = POSES[mood];
  const moving = !useReducedMotion() && cogSpeed > 0;
  const turn = useSharedValue(0);
  const blinkClock = useSharedValue(0);
  const blinking = useDerivedValue(() => blinkClock.get() >= BLINK_EVERY_MS);
  const { setActive } = useFrameCallback(({ timeSincePreviousFrame }) => {
    const ms = timeSincePreviousFrame ?? 0;
    turn.set((turn.get() + (cogSpeed * ms) / 1000) % FULL_TURN);
    blinkClock.set((blinkClock.get() + ms) % (BLINK_EVERY_MS + BLINK_MS));
  }, false);

  useEffect(() => setActive(moving), [setActive, moving]);

  return (
    <View style={styles.box}>
      <Canvas style={styles.canvas} onSize={size}>
        <Group transform={fit}>
          <Robot mood={mood} letter={letter} font={font} turn={turn} blinking={blinking} />
        </Group>
      </Canvas>
    </View>
  );
}

const overhang = `${(-100 * OVERHANG) / BOX.width}%` as const;

const styles = StyleSheet.create({
  box: { width: '100%', aspectRatio: BOX.width / BOX.height },
  canvas: { position: 'absolute', top: 0, bottom: 0, left: overhang, right: overhang },
});
