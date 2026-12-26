import { useEffect, useLayoutEffect, useReducer } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { voiceLines } from '../../content/voice-lines';
import { LessonCanvas } from '../canvas/LessonCanvas';
import { useRoundPlay } from '../count/useRound';
import type { Sum } from '../engine/adding';
import { placeOfHelp } from '../lesson/scene';
import { SparkBurst } from '../reward/SparkBurst';
import { Timo } from '../timo/Timo';
import type { Mood, Point } from '../types';
import { AgainButton } from '../ui/AgainButton';
import { HOUSE, Icon } from '../ui/Icon';
import { NextButton } from '../ui/NextButton';
import { useAway } from '../voice/useAway';
import { CogRow, Funnel, Machine, Pile, Shutter } from './AddingDrawings';
import { BODY, COG_ROW, FUNNEL, PILE, WRITING } from './layout';
import { bubbleLine, cogsIn, mayRemind, nextPlay, type Play, type Side, startPlay } from './play';

// Colours from docs/design/Zbrajanje.dc.html, places from layout.ts.

const SIDES: Side[] = ['first', 'second'];
const CARD_MIDDLE = {
  x: WRITING.left + WRITING.width / 2,
  y: WRITING.top + WRITING.height / 2,
};
const REMIND_MS = 8000; // without a tap, after Timo has finished talking or counting
const RATTLE = { by: 7, ms: 60, times: 10 };

type Props = {
  sums: Sum[]; // one for each round; a new list is a new game
  onRight: (sum: Sum) => void; // written without seeing the answer; keep it stable
  onDone: () => void; // the last sum is written; keep it stable
  onAgain: () => void; // after the last round: brings new `sums`
  onLeave: () => void;
};

/** The game "Stroj za zbrajanje": see docs/ARCHITECTURE.md. */
export function AddingScreen({ sums, onRight, onDone, onAgain, onLeave }: Props) {
  const [play, dispatch] = useReducer(nextPlay, sums[0], startPlay);
  const { sum, tapped, canWrite, round, before, missed, helped } = play;
  const { phase, glyph, shown, lines, lit } = round;
  const { onShown, settled, allSaid, takesInk } = useRoundPlay(round, dispatch, sum);
  const drawing = useSharedValue(false);
  const penAt = useSharedValue<Point | null>(null);
  const done = phase === 'done';

  // Before the screen is drawn, so the old sum is never seen in a new game. The first list does
  // nothing here: its round has not ended yet.
  useLayoutEffect(() => dispatch({ type: 'start', sum: sums[0] }), [sums]);
  const at = sums.indexOf(sum);
  const next = sums.at(at + 1);
  const played = done && next === undefined;
  useEffect(() => {
    if (played) onDone();
  }, [played, onDone]);
  const right = done && !helped;
  useEffect(() => {
    if (right) onRight(sum);
  }, [right, sum, onRight]);
  const goOn = () => (next === undefined ? onLeave() : dispatch({ type: 'start', sum: next }));

  // After the cogs of one funnel he says nothing, so there is nothing to wait for.
  const away = useAway();
  const waits = !away && (allSaid || round.say.length === 0) && mayRemind(play);
  useEffect(() => {
    if (!waits) return;
    const quiet = setTimeout(() => dispatch({ type: 'remind' }), REMIND_MS);
    return () => clearTimeout(quiet);
  }, [waits]);

  const inside = cogsIn(play);
  return (
    <View style={styles.screen}>
      <View style={styles.floor} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Natrag na igre"
        onPress={onLeave}
        style={styles.home}
      >
        <Icon paths={[HOUSE]} size={38} color="#12304A" />
      </Pressable>
      <Text accessibilityRole="header" style={styles.title}>
        Stroj za zbrajanje
      </Text>
      <View style={styles.bubble}>
        <Text style={styles.bubbleText}>{voiceLines[bubbleLine(play)].text}</Text>
      </View>
      <View style={styles.timo}>
        {/* Not the number on his chest: that is the answer. */}
        <Timo mood={moodOf(play)} letter="?" lookAt={penAt} />
      </View>

      {SIDES.map((side) => (
        <View key={side} style={[styles.funnel, { left: FUNNEL.left[side] }]}>
          <Funnel
            key={at} // the cogs of a new sum are all above it again
            side={side}
            value={sum[side]}
            inside={inside[side]}
            onTap={
              tapped.includes(side) ? undefined : () => settled && dispatch({ type: 'tap', side })
            }
          />
        </View>
      ))}
      <Text style={styles.plus}>+</Text>
      {missed && !done && (
        <View style={styles.cogRow} pointerEvents="none">
          <CogRow sum={sum} lit={phase === 'count' ? lit : undefined} />
        </View>
      )}

      <Rattling on={done}>
        <Machine />
        {/* It stays mounted for all sums, also in a new game, because it remembers that a pen is in
            use: a hand that rests on it must not draw. */}
        <LessonCanvas
          glyph={glyph}
          lesson={shown}
          place={placeOfHelp(round)}
          lines={before.length > 0 ? [...before, ...lines] : lines}
          onLine={(line, card) => dispatch({ type: 'line', line, card })}
          takesInk={takesInk && canWrite}
          showStroke={phase === 'replay' || phase === 'together'}
          onShown={onShown}
          drawing={drawing}
          penAt={penAt}
          style={styles.card}
        />
        {!canWrite && (
          <View style={styles.card} pointerEvents="none">
            <Shutter />
          </View>
        )}
      </Rattling>

      {done && (
        <View style={styles.pile} pointerEvents="none">
          <Pile sum={sum} />
        </View>
      )}
      {done && <SparkBurst from={CARD_MIDDLE} />}
      {done && allSaid && (
        <View style={styles.next}>
          {played && <AgainButton onPress={onAgain} />}
          <NextButton onPress={goOn} />
        </View>
      )}
    </View>
  );
}

/** The machine shakes when it gives out the cogs. With reduced motion it stands still. */
function Rattling({ on, children }: { on: boolean; children: React.ReactNode }) {
  const still = useReducedMotion();
  const x = useSharedValue(0);
  const shaking = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  useEffect(() => {
    if (!on || still) return;
    const { by, ms, times } = RATTLE;
    const shake = withSequence(withTiming(by, { duration: ms }), withTiming(-by, { duration: ms }));
    x.set(withSequence(withRepeat(shake, times), withTiming(0, { duration: ms })));
    return () => x.set(0);
  }, [on, still, x]);
  return <Animated.View style={[styles.machine, shaking]}>{children}</Animated.View>;
}

function moodOf({ canWrite, round: { phase, shown } }: Play): Mood {
  if (phase === 'done') return 'cheer';
  if (phase !== 'write') return 'show';
  return canWrite && shown.misses > 0 ? 'encourage' : 'think';
}

const text = { fontFamily: 'Baloo2_700Bold', color: '#12304A' };

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#DCEBF3' },
  floor: {
    position: 'absolute',
    top: 700,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#C98A4B',
  },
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
  title: { ...text, position: 'absolute', left: 124, top: 34, fontSize: 32, lineHeight: 52 },
  bubble: {
    position: 'absolute',
    left: 32,
    top: 190,
    width: 350,
    paddingVertical: 16,
    paddingHorizontal: 22,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
  },
  bubbleText: { ...text, fontSize: 34, lineHeight: 40, textAlign: 'center' },
  // His raised claws reach past this box, so nothing here may clip.
  timo: { position: 'absolute', left: 76, top: 380, width: 260 },
  funnel: { position: 'absolute', top: FUNNEL.top, width: FUNNEL.width, height: FUNNEL.height },
  plus: {
    ...text,
    position: 'absolute',
    left: 700,
    top: 186,
    width: 80,
    fontSize: 72,
    lineHeight: 90,
    textAlign: 'center',
  },
  cogRow: { position: 'absolute', ...COG_ROW },
  machine: { position: 'absolute', ...BODY },
  card: {
    position: 'absolute',
    left: WRITING.left - BODY.left,
    top: WRITING.top - BODY.top,
    width: WRITING.width,
    height: WRITING.height,
    borderRadius: 36,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  pile: { position: 'absolute', ...PILE },
  next: { position: 'absolute', right: 32, top: 24, flexDirection: 'row', gap: 20 },
});
