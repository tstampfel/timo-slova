import { Canvas, Group, Path } from '@shopify/react-native-skia';
import { useRouter } from 'expo-router';
import { type ComponentProps, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { type SharedValue, useAnimatedReaction, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { voiceLines } from '../../content/voice-lines';
import { LessonCanvas } from '../canvas/LessonCanvas';
import { Confetti } from '../confetti/Confetti';
import { useConfetti } from '../confetti/useConfetti';
import type { ConfettiSize } from '../engine/confetti';
import { RewardScreen } from '../reward/RewardScreen';
import { Timo } from '../timo/Timo';
import { rightOf } from '../strokes/free';
import type { Glyph, Point, Step } from '../types';
import { HOUSE, Icon } from '../ui/Icon';
import { ListenButton } from '../ui/ListenButton';
import { NextButton } from '../ui/NextButton';
import { useLeaving } from '../ui/useLeaving';
import { bubbleLine, bubbleText } from './bubble';
import { hasReward, placeOfHelp } from './scene';
import { type LessonOptions, useLesson } from './useLesson';

// Sizes and colours from docs/design/Main.dc.html, on its 1280 x 800 screen.

const STEPS: [Step, string][] = [
  ['watch', 'Gledaj'],
  ['trace', 'Prati'],
  ['help', 'Pomozi'],
  ['alone', 'Sam'],
];

const CARD_MIDDLE = { x: 844, y: 418 };
// Beside the steps, and between the card and Timo with his bubble.
const STARS = [
  { x: 170, y: 60 },
  { x: 250, y: 60 },
  { x: 1030, y: 60 },
  { x: 1110, y: 60 },
  { x: 416, y: 130 },
  { x: 416, y: 320 },
  { x: 416, y: 510 },
  { x: 416, y: 700 },
];

type LessonScreenProps = LessonOptions & {
  glyph: Glyph;
  before?: Point[][]; // ink that stays on the card to the left of the glyph, in writing box units
  confetti?: ConfettiSize | null; // for a glyph without a reward, when it finishes something
  // Goes on after the lesson, with the ink of the child; without it, "Dalje" goes back.
  onNext?: (ink: Point[][]) => void;
};

export function LessonScreen(props: LessonScreenProps) {
  const { glyph, before, confetti: doneConfetti, onNext, ...options } = props;
  const { scene, dispatch, onShown, line, allSaid, takesInk } = useLesson(glyph, options);
  const { busy, lesson, shown, lines, mood } = scene;
  const confetti = useConfetti(glyph);
  const drawing = useSharedValue(false);
  const penAt = useSharedValue<Point | null>(null);
  const leave = useLeave();
  const { leaving, go } = useLeaving();
  const goOn = () => (onNext ? onNext(lines) : leave());
  const kept = useMemo(() => [...(before ?? []), ...lines], [before, lines]);
  // A swipe brings the navigation bar back over the bottom 60, so everything ends 12 above it.
  const bottom = 72;

  if (!busy && hasReward(scene)) {
    const says = voiceLines[line]?.text;
    return (
      <RewardScreen
        glyph={glyph}
        ink={lines}
        confetti={confetti}
        says={says}
        onAgain={allSaid ? () => dispatch({ type: 'sayWord' }) : undefined}
        onNext={allSaid ? goOn : undefined}
        onLeave={leave}
      />
    );
  }

  return (
    <View style={styles.screen}>
      <Hills />
      {lesson.done && !busy && doneConfetti && (
        <Confetti size={doneConfetti} around={CARD_MIDDLE} stars={STARS} hidden={leaving} />
      )}
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Natrag"
          onPress={go(leave)}
          style={styles.button}
        >
          <Icon paths={[HOUSE]} size={38} color="#12304A" />
        </Pressable>
        <View style={styles.steps}>
          {STEPS.map(([step, name], i) => (
            <StepLabel key={step} number={i + 1} name={name} on={step === shown.step} />
          ))}
        </View>
        <ListenButton onPress={() => dispatch({ type: 'listen' })} />
      </View>

      <View style={styles.bubble}>
        <Text style={styles.bubbleText}>
          {bubbleText(glyph, bubbleLine(line, scene, `step-${lesson.step}`))}
        </Text>
        <Canvas style={styles.bubbleTail}>
          <Path path="M0 0H44L20 28Z" color="#FFFFFF" />
        </Canvas>
      </View>
      <View style={styles.timo}>
        <WatchingTimo mood={mood} letter={glyph.id} drawing={drawing} lookAt={penAt} />
      </View>

      <LessonCanvas
        glyph={scene.glyph}
        lesson={shown}
        place={placeOfHelp(scene)}
        lines={kept}
        onLine={(drawn, card) =>
          dispatch({ type: 'line', line: drawn, card: before ? rightOf(before, card) : card })
        }
        takesInk={takesInk}
        showStroke={busy === 'replay' || busy === 'together'}
        onShown={onShown}
        drawing={drawing}
        penAt={penAt}
        style={[styles.card, { bottom }]}
      />
      {lesson.done && !busy && allSaid && (
        <NextButton onPress={go(goOn)} style={[styles.next, { bottom: bottom + 28 }]} />
      )}
    </View>
  );
}

/** Goes back once: a second tap while the screen is closing must not close the next one too. */
function useLeave() {
  const router = useRouter();
  const left = useRef(false);
  return () => {
    if (left.current) return;
    left.current = true;
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };
}

type WatchingTimoProps = ComponentProps<typeof Timo> & { drawing: SharedValue<boolean> };

/** While the child draws, Timo watches. A component of its own, so only Timo renders again. */
export function WatchingTimo({ mood, drawing, ...timo }: WatchingTimoProps) {
  const [watching, setWatching] = useState(false);
  useAnimatedReaction(
    () => drawing.get(),
    (now, before) => {
      if (now !== before) scheduleOnRN(setWatching, now);
    },
  );
  return <Timo mood={watching ? 'watch' : mood} {...timo} />;
}

function StepLabel({ number, name, on }: { number: number; name: string; on: boolean }) {
  return (
    <View style={[styles.step, on && styles.stepOn]}>
      <View style={[styles.stepDot, on && styles.stepDotOn]}>
        <Text style={styles.stepText}>{number}</Text>
      </View>
      <Text style={[styles.stepText, on && styles.stepTextOn]}>{name}</Text>
    </View>
  );
}

export function Hills() {
  const { width, height } = useWindowDimensions();
  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Group transform={[{ scaleX: width / 1280 }, { scaleY: height / 800 }]}>
        <Path path="M0 620 Q220 520 470 610 T960 590 T1280 620 V800 H0 Z" color="#7CC7A6" />
        <Path path="M0 700 Q300 620 620 700 T1280 680 V800 H0 Z" color="#4FA886" />
      </Group>
    </Canvas>
  );
}

const text = { fontFamily: 'Baloo2_700Bold', color: '#12304A' } as const;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#BFE4F2' },
  header: {
    position: 'absolute',
    left: 32,
    right: 32,
    top: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  button: {
    width: 72,
    height: 72,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  steps: { flexDirection: 'row', gap: 12 },
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 64,
    paddingLeft: 14,
    paddingRight: 24,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
  },
  stepOn: { backgroundColor: '#12304A' },
  stepDot: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#D9ECF5',
  },
  stepDotOn: { backgroundColor: '#FFC533' },
  stepText: { ...text, fontSize: 24, lineHeight: 40 },
  stepTextOn: { color: '#FFFFFF' },
  bubble: {
    position: 'absolute',
    left: 48,
    top: 164,
    width: 344,
    paddingVertical: 20,
    paddingHorizontal: 26,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
  },
  bubbleText: { ...text, fontSize: 32, lineHeight: 40, textAlign: 'center' },
  bubbleTail: { position: 'absolute', left: 150, bottom: -26, width: 44, height: 28 },
  // His raised claws reach past this box, so nothing here may clip.
  timo: { position: 'absolute', left: 64, top: 336, width: 312 },
  card: {
    position: 'absolute',
    left: 440,
    right: 32,
    top: 108,
    borderRadius: 44,
    backgroundColor: '#FFFFFF',
  },
  next: { position: 'absolute', right: 60 },
});
