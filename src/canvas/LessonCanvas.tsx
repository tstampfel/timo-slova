import { Baloo2_800ExtraBold } from '@expo-google-fonts/baloo-2/800ExtraBold';
import { Canvas, Group, type SkSize, useFont } from '@shopify/react-native-skia';
import { type ComponentProps, useEffect, useLayoutEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  cancelAnimation,
  Easing,
  ReduceMotion,
  type SharedValue,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { HOME, type Place, placeStroke } from '../strokes/free';
import type { Glyph, LessonState, Stroke } from '../types';
import { Arrow, CARD, Demo, Letter, StartDot, WritingLines } from './GuideDrawings';
import { guidesFor } from './guides';
import { writingSquare } from './ink';
import { WritingCanvas } from './WritingCanvas';

const DEMO_STROKE_MS = 900;

type Props = Omit<ComponentProps<typeof WritingCanvas>, 'drawing'> & {
  glyph: Glyph;
  lesson: Pick<LessonState, 'step' | 'stroke' | 'misses'>;
  inWord?: boolean;
  place?: Place; // where the child writes the glyph: the help for the current stroke goes there
  takesInk: boolean;
  drawing: SharedValue<boolean>;
  showStroke: boolean; // Timo draws the current stroke; not for the watch step
  showWay?: boolean; // the dot and the arrow of the current stroke, also in a step without them
  onShown: () => void; // Timo has drawn the letter in the watch step, or the stroke of showStroke
};

/**
 * The writing card with the help for each lesson step. Keep it mounted for a whole lesson, like
 * WritingCanvas. The guides have their own canvases, so moving the pen never redraws them.
 */
export function LessonCanvas({
  glyph,
  lesson,
  inWord,
  place = HOME,
  showStroke,
  showWay = false,
  onShown,
  takesInk,
  drawing,
  style,
  ...ink
}: Props) {
  const { step, stroke, misses } = lesson;
  const guides = guidesFor(step, misses, inWord);
  const current = placeStroke(glyph.strokes[stroke], place);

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

  // The dot and the arrow step aside while the child draws. They say "your turn", so they are not
  // there at all while the card takes no ink.
  const pointers = useDerivedValue(() => (drawing.get() ? 0 : 1));

  return (
    <View style={[styles.card, style]}>
      <Canvas style={styles.layer} onSize={size}>
        <Group transform={fit}>
          <WritingLines />
          {guides.letter && <Letter strokes={glyph.strokes} look={guides.letter} />}
          {step === 'watch' && <RunningDemo strokes={glyph.strokes} onDone={onShown} />}
        </Group>
      </Canvas>
      <WritingCanvas {...ink} takesInk={takesInk} drawing={drawing} />
      {/* Above the ink, because a stroke can start on an accepted one or cross it. */}
      <View style={styles.layer} pointerEvents="none">
        <Canvas style={styles.fill}>
          <Group transform={fit} opacity={pointers}>
            {takesInk && (guides.arrow || showWay) && <Arrow stroke={current} />}
            {takesInk && (guides.dot || showWay) && (
              <StartDot stroke={current} number={stroke + 1} font={font} />
            )}
          </Group>
          <Group transform={fit}>
            {showStroke && <RunningDemo strokes={[current]} onDone={onShown} />}
          </Group>
        </Canvas>
      </View>
    </View>
  );
}

/** Draws the strokes once, one after the other, and leaves them on screen. */
function RunningDemo({ strokes, onDone }: { strokes: Stroke[]; onDone: () => void }) {
  const still = useReducedMotion();
  const progress = useSharedValue(0);
  const latestOnDone = useRef<() => void>(null);
  useLayoutEffect(() => {
    latestOnDone.current = onDone;
    return () => {
      latestOnDone.current = null;
    };
  }, [onDone]);

  const count = strokes.length;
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

  return <Demo strokes={strokes} progress={progress} still={still} />;
}

const styles = StyleSheet.create({
  card: { flex: 1 },
  layer: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 },
  fill: { flex: 1 },
});
