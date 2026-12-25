import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';

import { voiceLines } from '../../content/voice-lines';
import { LessonCanvas } from '../canvas/LessonCanvas';
import { pegCount } from '../engine/counting';
import { SparkBurst } from '../reward/SparkBurst';
import { Timo } from '../timo/Timo';
import type { Mood, Point } from '../types';
import { HOUSE, Icon } from '../ui/Icon';
import { NextButton } from '../ui/NextButton';
import { Pegboard } from './Pegboard';
import type { Round } from './round';
import { countedWords } from './texts';
import { useRound } from './useRound';

// Sizes and colours as on the counting screen and the lesson, on the 1280 x 800 screen.
// The tablet's navigation bar covers the bottom 60, so everything that matters ends above 740.

const CARD_MIDDLE = { x: 836, y: 480 };
const BOARD_TOP = 40;
const GAP = 20;

type Props = {
  rounds: number[]; // all different
  onDone: () => void; // the last number is written; keep it stable
  onNext: () => void; // after the last round
  onHome: () => void;
};

/**
 * The rounds of "Koliko ih je?". The writing card stays mounted for all of them, because it
 * remembers that a pen is in use: a hand that rests on it after "Dalje" must not draw.
 */
export function HowManyScreen({ rounds, onDone, onNext, onHome }: Props) {
  const { round, dispatch, onShown, allSaid, takesInk } = useRound(rounds[0]);
  const { value, phase, glyph, shown, lines, lit, helped } = round;
  const drawing = useSharedValue(false);
  const penAt = useSharedValue<Point | null>(null);
  const done = phase === 'done';
  const next = rounds.at(rounds.indexOf(value) + 1);
  const played = done && next === undefined;
  useEffect(() => {
    if (played) onDone();
  }, [played, onDone]);
  const goOn = () => (next === undefined ? onNext() : dispatch({ type: 'start', value: next }));

  const bubble = bubbleText(round);
  const boardHeight = pegCount(value) > 5 ? 244 : 164;
  return (
    <View style={styles.screen}>
      <View style={styles.floor} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Natrag na brojeve"
        onPress={onHome}
        style={styles.home}
      >
        <Icon paths={[HOUSE]} size={38} color="#12304A" />
      </Pressable>
      <View style={styles.bubble}>
        {/* Counting past five fills the bubble with words. */}
        <Text style={[styles.bubbleText, bubble.length > 30 && styles.smallBubbleText]}>
          {bubble}
        </Text>
      </View>
      <View style={styles.timo}>
        {/* Not the number on his chest: that is the answer. */}
        <Timo mood={moodOf(round)} letter="?" lookAt={penAt} />
      </View>

      <View style={styles.board}>
        <Pegboard
          value={value}
          height={boardHeight}
          cogs={PEGS.slice(0, value)}
          lit={phase === 'count' ? lit : undefined}
          onTap={ignoreTap}
        />
      </View>
      <LessonCanvas
        glyph={glyph}
        lesson={shown}
        place={round.places[0]}
        lines={lines}
        onLine={(line) => dispatch({ type: 'line', line })}
        takesInk={takesInk}
        showStroke={phase === 'replay' || phase === 'together'}
        showWay={helped}
        onShown={onShown}
        drawing={drawing}
        penAt={penAt}
        style={[styles.card, { top: BOARD_TOP + boardHeight + GAP }]}
      />
      {done && <SparkBurst from={CARD_MIDDLE} />}
      {done && allSaid && <NextButton onPress={goOn} style={styles.next} />}
    </View>
  );
}

const PEGS = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const ignoreTap = () => {}; // the cogs are only there to be counted

/** While Timo draws after counting, the counted words stay. */
function bubbleText({ phase, lit, say }: Round): string {
  if (phase === 'count' || phase === 'replay') return countedWords(lit);
  return voiceLines[say[0]].text;
}

function moodOf({ phase, helped }: Round): Mood {
  if (phase === 'done') return 'cheer';
  if (phase !== 'write') return 'show';
  return helped ? 'encourage' : 'think';
}

const text = { fontFamily: 'Baloo2_700Bold', color: '#12304A' };

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F3DDB3' },
  floor: {
    position: 'absolute',
    top: 700,
    bottom: 0,
    left: 0,
    right: 0,
    borderTopWidth: 14,
    borderColor: '#8F6637',
    backgroundColor: '#B98A55',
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
  bubble: {
    position: 'absolute',
    left: 48,
    top: 148,
    width: 344,
    paddingVertical: 20,
    paddingHorizontal: 24,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
  },
  bubbleText: { ...text, fontSize: 32, lineHeight: 38, textAlign: 'center' },
  smallBubbleText: { fontSize: 26, lineHeight: 31 },
  // His raised claws reach past this box, so nothing here may clip.
  timo: { position: 'absolute', left: 64, top: 330, width: 312 },
  board: { position: 'absolute', left: 440, top: BOARD_TOP },
  card: {
    position: 'absolute',
    left: 440,
    width: 792,
    bottom: 72,
    borderRadius: 44,
    backgroundColor: '#FFFFFF',
  },
  next: { position: 'absolute', right: 76, bottom: 100 },
});
