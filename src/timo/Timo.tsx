import { Baloo2_800ExtraBold } from '@expo-google-fonts/baloo-2/800ExtraBold';
import { Canvas, Group, useFont, type SkSize } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import {
  measure,
  useAnimatedRef,
  useDerivedValue,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';

import type { Mood } from '../types';
import { approach, approachPose, gazeAt } from './motion';
import { BOX, OVERHANG, POSES } from './poses';
import { Robot } from './Robot';

const BLINK_EVERY_MS = 3600;
const BLINK_MS = 140;
/** Whole turns for every cog, so starting again from 0 is not visible. */
const FULL_TURN = 1440;

type TimoProps = {
  mood: Mood;
  letter: string;
  /**
   * A point for his eyes to follow, such as the pen, in window coordinates (`absoluteX` and
   * `absoluteY` of a gesture). While it is null his eyes do what the mood says.
   */
  lookAt?: SharedValue<{ x: number; y: number } | null>;
};

/**
 * Fills the width of its parent and keeps the design's 240:300 shape.
 * Raised claws draw a little past the sides, so the parent must not clip them.
 */
export function Timo({ mood, letter, lookAt }: TimoProps) {
  const font = useFont(Baloo2_800ExtraBold, 40);
  const size = useSharedValue<SkSize>({ width: 0, height: 0 });
  const fit = useDerivedValue(() => [
    { scale: size.get().width / (BOX.width + 2 * OVERHANG) },
    { translateX: OVERHANG },
  ]);

  const target = POSES[mood];
  const still = useAnimationsRemoved();
  const box = useAnimatedRef<View>();
  const pose = useSharedValue(target);
  const gaze = useSharedValue(target.gaze);
  const turn = useSharedValue(0);
  const blinkClock = useSharedValue(0);
  const blinking = useDerivedValue(() => blinkClock.get() >= BLINK_EVERY_MS);

  const { setActive } = useFrameCallback(({ timeSincePreviousFrame }) => {
    const ms = timeSincePreviousFrame ?? 0;
    const shown = approachPose(pose.get(), target, ms);
    pose.set(shown);
    turn.set((turn.get() + (shown.cogSpeed[0] * ms) / 1000) % FULL_TURN);
    blinkClock.set((blinkClock.get() + ms) % (BLINK_EVERY_MS + BLINK_MS));

    const point = lookAt?.get();
    const place = point ? measure(box) : null;
    gaze.set(approach(gaze.get(), point && place ? gazeAt(point, place) : target.gaze, ms));
  }, false);

  useEffect(() => {
    setActive(!still);
    if (still) {
      pose.set(target);
      gaze.set(target.gaze);
      blinkClock.set(0);
    }
  }, [setActive, still, target, pose, gaze, blinkClock]);

  return (
    <View ref={box} style={styles.box}>
      <Canvas style={styles.canvas} onSize={size}>
        <Group transform={fit}>
          <Robot
            pose={pose}
            gaze={gaze}
            letter={letter}
            font={font}
            turn={turn}
            blinking={blinking}
          />
        </Group>
      </Canvas>
    </View>
  );
}

/** Android's "remove animations". Reanimated only reads it when the app starts. */
function useAnimationsRemoved(): boolean {
  const [removed, setRemoved] = useState(useReducedMotion());
  useEffect(() => {
    const change = AccessibilityInfo.addEventListener('reduceMotionChanged', setRemoved);
    AccessibilityInfo.isReduceMotionEnabled().then(setRemoved);
    return () => change.remove();
  }, []);
  return removed;
}

const overhang = `${(-100 * OVERHANG) / BOX.width}%` as const;

const styles = StyleSheet.create({
  box: { width: '100%', aspectRatio: BOX.width / BOX.height },
  canvas: { position: 'absolute', top: 0, bottom: 0, left: overhang, right: overhang },
});
