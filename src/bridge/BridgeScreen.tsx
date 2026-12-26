import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { voiceLines } from '../../content/voice-lines';
import { LessonCanvas } from '../canvas/LessonCanvas';
import type { Round } from '../count/round';
import type { Task } from '../count/tasks';
import { useRound } from '../count/useRound';
import { placeOfHelp } from '../lesson/scene';
import type { World } from '../map/lettersMap';
import { SparkBurst } from '../reward/SparkBurst';
import { Timo } from '../timo/Timo';
import type { Mood, Point } from '../types';
import { AgainButton } from '../ui/AgainButton';
import { BubbleText } from '../ui/BubbleText';
import { HOUSE, Icon } from '../ui/Icon';
import { LOUDSPEAKER } from '../ui/ListenButton';
import { StillCanvas } from '../ui/StillCanvas';
import { useAway } from '../voice/useAway';
import { BigGlyph, Friend, River } from './BridgeDrawings';
import { CARD, HANDS, TIMO, timoLeft } from './layout';
import { Plank } from './Plank';
import { STEP_MS, useCrossing } from './useCrossing';

// Colours from docs/design/Most.dc.html. The tablet's navigation bar covers the bottom 60, so
// everything that matters ends above 732.

/** How long the letter is on the card at least, before the child writes it. */
const SHOW_MS = 2000;
const HOP = 26;

type Props = {
  tasks: Task[]; // one for each plank, each with another glyph; a new list is a new game
  world: World; // of the robot friend
  onDone: () => void; // the last plank is there; keep it stable
  onAgain: () => void; // after the high-five: brings new `tasks`
  onLeave: () => void;
};

/**
 * "Most za Timu": every written letter or number becomes a plank, then Timo walks over the bridge.
 * As in GameScreen, the writing card stays mounted, also in a new game: it remembers the pen.
 */
export function BridgeScreen({ tasks, world, onDone, onAgain, onLeave }: Props) {
  const [last, setLast] = useState<Task>(); // the task of the last plank, once Timo may cross
  const { round, dispatch, onShown, asked, allSaid, mayRepeat, takesInk } = useRound(
    tasks[0],
    last,
  );
  const { task, phase, glyph, shown, lines } = round;
  const drawing = useSharedValue(false);
  const penAt = useSharedValue<Point | null>(null);
  const away = useAway();
  // Before the screen is drawn, so the old bridge is never seen with the new tasks.
  useLayoutEffect(() => dispatch({ type: 'start', task: tasks[0] }), [tasks, dispatch]);

  const at = tasks.findIndex((one) => one.glyph === task.glyph);
  const next = tasks.at(at + 1);
  const done = phase === 'done';
  const played = done && next === undefined;
  useEffect(() => {
    if (played) onDone();
  }, [played, onDone]);
  useEffect(() => {
    if (done && allSaid && next) dispatch({ type: 'start', task: next });
  }, [done, allSaid, next, dispatch]);
  if (played && allSaid && last !== task) setLast(task);

  const crossing = last === task;
  const sounds = useMemo(() => tasks.map(({ glyph: { sound } }) => sound), [tasks]);
  const { step, lit, met, over } = useCrossing(sounds, crossing);

  // The letter is on the card until Timo has asked for it, or the child begins to write. A tap on
  // the speaker is one more look.
  const [looks, setLooks] = useState(0);
  const [seen, setSeen] = useState<{ task: Task; looks: number }>();
  useEffect(() => {
    if (away) return;
    const enough = setTimeout(() => setSeen({ task, looks }), SHOW_MS);
    return () => clearTimeout(enough);
  }, [task, looks, away]);
  const [begun, setBegun] = useState<typeof seen>();
  const isThisLook = (look: typeof seen) => look?.task === task && look.looks === looks;
  const showing = phase === 'write' && !isThisLook(begun) && !(asked && isThisLook(seen));
  const begin = () => setBegun({ task, looks });
  useAnimatedReaction(
    () => drawing.get(), // not a hand that only rests there
    (now, before) => {
      if (now && !before) scheduleOnRN(begin);
    },
  );

  const listen = () => {
    if (!mayRepeat || drawing.get()) return; // a resting hand must not take the line away
    dispatch({ type: 'again' });
    setLooks((count) => count + 1);
  };

  return (
    <View style={styles.screen}>
      <StillCanvas style={StyleSheet.absoluteFill} pointerEvents="none">
        <River planks={tasks.length} />
      </StillCanvas>
      <Friend world={world} armUp={step > tasks.length} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Natrag na igre"
        onPress={onLeave}
        style={styles.home}
      >
        <Icon paths={[HOUSE]} size={38} color="#12304A" />
      </Pressable>
      <Text accessibilityRole="header" style={styles.title}>
        Most za Timu
      </Text>
      {(!crossing || met) && (
        <View style={[styles.bubble, met && styles.bubbleAcross]}>
          <BubbleText
            style={styles.bubbleText}
            text={met ? voiceLines.bravo.text : bubbleText(round)}
          />
        </View>
      )}

      <View style={[styles.card, crossing && styles.hidden]}>
        {showing && <BigGlyph glyph={glyph} place={placeOfHelp(round)} light={lines.length > 0} />}
        <LessonCanvas
          glyph={glyph}
          lesson={shown}
          place={placeOfHelp(round)}
          lines={lines}
          onLine={(line, card) => dispatch({ type: 'line', line, card })}
          takesInk={takesInk}
          showStroke={phase === 'replay' || phase === 'together'}
          onShown={onShown}
          drawing={drawing}
          penAt={penAt}
        />
      </View>
      {phase === 'write' && asked && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Poslušaj opet"
          onPress={listen}
          style={styles.speaker}
        >
          <Icon paths={LOUDSPEAKER} size={56} color="#FFFFFF" />
        </Pressable>
      )}

      {tasks.slice(0, done ? at + 1 : at).map((one, i) => (
        <Plank key={one.glyph.id} letter={one.glyph.id} place={i} lit={lit === i + 1} />
      ))}
      <WalkingTimo step={step} planks={tasks.length}>
        {/* Not the letter on his chest: the child writes it from memory. */}
        <Timo mood={met ? 'cheer' : crossing ? 'idle' : moodOf(round)} letter="?" lookAt={penAt} />
      </WalkingTimo>
      {met && <SparkBurst from={HANDS} />}
      {over && (
        <View style={styles.again}>
          <AgainButton onPress={onAgain} />
        </View>
      )}
    </View>
  );
}

/** The sound is only heard, never shown. */
function bubbleText({ task, say }: Round): string {
  return voiceLines[say.find((id) => id !== task.sound) ?? task.ask].text;
}

function moodOf({ phase, shown }: Round): Mood {
  if (phase === 'done') return 'cheer';
  if (phase !== 'write') return 'show';
  return shown.misses > 0 ? 'encourage' : 'think';
}

type WalkProps = { step: number; planks: number; children: React.ReactNode };

/** Hops from place to place. With reduced motion he is there at once. */
function WalkingTimo({ step, planks, children }: WalkProps) {
  const x = useSharedValue(timoLeft(0, planks));
  const y = useSharedValue(0);
  const walking = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { translateY: y.get() }],
  }));
  useEffect(() => {
    const left = timoLeft(step, planks);
    if (step === 0) {
      x.set(left); // a new game
      y.set(0); // the old one may have begun a hop
      return;
    }
    const half = { duration: STEP_MS / 2 };
    x.set(withTiming(left, { duration: STEP_MS }));
    y.set(withSequence(withTiming(-HOP, half), withTiming(0, half)));
  }, [step, planks, x, y]);
  return (
    <Animated.View style={[styles.timo, walking]} pointerEvents="none">
      {children}
    </Animated.View>
  );
}

const text = { fontFamily: 'Baloo2_700Bold', color: '#12304A' };

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#BFE4F2' },
  home: {
    position: 'absolute',
    left: 32,
    top: 24,
    width: 72,
    height: 72,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  title: { ...text, position: 'absolute', left: 132, top: 26, fontSize: 52, lineHeight: 66 },
  bubble: {
    position: 'absolute',
    left: 36,
    top: 112,
    width: 400,
    paddingVertical: 14,
    paddingHorizontal: 22,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
  },
  bubbleAcross: { left: 766 },
  bubbleText: { ...text, fontSize: 34, lineHeight: 40, textAlign: 'center' },
  card: { position: 'absolute', ...CARD, borderRadius: 36, backgroundColor: '#FFFFFF' },
  hidden: { opacity: 0 },
  // Higher than in the design, away from the hand that writes.
  speaker: {
    position: 'absolute',
    left: 856,
    top: CARD.top,
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#12304A',
  },
  timo: { position: 'absolute', left: 0, top: TIMO.top, width: TIMO.width },
  again: { position: 'absolute', right: 68, bottom: 92 },
});
