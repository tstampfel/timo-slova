import { Baloo2_800ExtraBold } from '@expo-google-fonts/baloo-2/800ExtraBold';
import { Canvas, Group, type SkSize, useFont } from '@shopify/react-native-skia';
import { type ComponentProps, useEffect, useLayoutEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { Glyph, LessonState } from '../types';
import { Arrow, CARD, Demo, Letter, StartDot, WritingLines } from './GuideDrawings';
import { guidesFor } from './guides';
import { writingSquare } from './ink';
import { WritingCanvas } from './WritingCanvas';

const DEMO_STROKE_MS = 900;

type Props = Pick<ComponentProps<typeof WritingCanvas>, 'lines' | 'onLine' | 'style'> & {
  glyph: Glyph;
  lesson: Pick<LessonState, 'step' | 'stroke' | 'misses'>;
  onDemoDone: () => void; // the whole letter has been drawn in the watch step
};

/**
 * The writing card with the help for each lesson step. Keep it mounted for a whole lesson, like
 * WritingCanvas. The guides have their own canvases, so moving the pen never redraws them.
 */
export function LessonCanvas({ glyph, lesson, onDemoDone, lines, onLine, style }: Props) {
  const { step, stroke, misses } = lesson;
  const guides = guidesFor(step, misses);
  const current = glyph.strokes[stroke];

  const font = useFont(Baloo2_800ExtraBold, 32);
  const size = useSharedValue<SkSize>({ width: 0, height: 0 });
  const fit = useDerivedValue(() => {
    const { side } = writingSquare(size.get());
    const scale = side / writingSquare(CARD).side;
    return [
      { translateX: (size.get().width - CARD.width * scale) / 2 },
      { translateY: (size.get().height - CARD.height * scale) / 2 },
      { scale },
    ];
  });

  // The dot and the arrow step aside while the child draws.
  const drawing = useSharedValue(false);
  const pointers = useDerivedValue(() => (drawing.get() ? 0 : 1));

  return (
    <View style={[styles.card, style]}>
      <Canvas style={styles.layer} onSize={size}>
        <Group transform={fit}>
          <WritingLines />
          {guides.letter && <Letter strokes={glyph.strokes} look={guides.letter} />}
          {guides.arrow && (
            <Group opacity={pointers}>
              <Arrow stroke={current} />
            </Group>
          )}
          {step === 'watch' && <RunningDemo key={glyph.id} glyph={glyph} onDone={onDemoDone} />}
        </Group>
      </Canvas>
      <WritingCanvas lines={lines} onLine={onLine} drawing={drawing} />
      {/* Above the ink, because a stroke can start where an accepted one already is. */}
      <View style={styles.layer} pointerEvents="none">
        <Canvas style={styles.fill}>
          <Group transform={fit} opacity={pointers}>
            {guides.dot && <StartDot stroke={current} number={stroke + 1} font={font} />}
          </Group>
        </Canvas>
      </View>
    </View>
  );
}

/** Draws the letter once, stroke by stroke, and leaves it on screen. */
function RunningDemo({ glyph, onDone }: { glyph: Glyph; onDone: () => void }) {
  const still = useReducedMotion();
  const progress = useSharedValue(0);
  const latestOnDone = useRef<() => void>(null);
  useLayoutEffect(() => {
    latestOnDone.current = onDone;
    return () => {
      latestOnDone.current = null;
    };
  }, [onDone]);

  const count = glyph.strokes.length;
  useEffect(() => {
    const done = () => latestOnDone.current?.();
    // Never reduced here: without motion the strokes still appear one by one, in the same time.
    const config = {
      duration: count * DEMO_STROKE_MS,
      easing: Easing.linear,
      reduceMotion: ReduceMotion.Never,
    };
    progress.set(
      withTiming(count, config, (finished) => {
        'worklet';
        if (finished) scheduleOnRN(done);
      }),
    );
    return () => cancelAnimation(progress);
  }, [count, progress]);

  return <Demo strokes={glyph.strokes} progress={progress} still={still} />;
}

const styles = StyleSheet.create({
  card: { flex: 1 },
  layer: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 },
  fill: { flex: 1 },
});
