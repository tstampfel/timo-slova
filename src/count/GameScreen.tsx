import { type ReactNode, useEffect, useLayoutEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';

import { voiceLines } from '../../content/voice-lines';
import { LessonCanvas } from '../canvas/LessonCanvas';
import { placeOfHelp } from '../lesson/scene';
import { SparkBurst } from '../reward/SparkBurst';
import { Timo } from '../timo/Timo';
import type { Mood, Point } from '../types';
import { AgainButton } from '../ui/AgainButton';
import { HOUSE, Icon } from '../ui/Icon';
import { NextButton } from '../ui/NextButton';
import { BOARD } from './layout';
import type { Round } from './round';
import type { Task } from './tasks';
import { readWords } from './texts';
import { useRound } from './useRound';

// Sizes and colours as on the counting screen and the lesson, on the 1280 x 800 screen.
// The tablet's navigation bar covers the bottom 60, so everything that matters ends above 740.

export const CARD_BOTTOM = 72; // from the bottom of the screen
const CARD_MIDDLE = { x: 836, y: 480 };
const CARD_ALONE = { top: 108, middle: { x: 836, y: 418 } }; // without a board, as in a lesson
const GAP = 20;

type Props = {
  tasks: Task[]; // one for each round, each with another glyph; a new list is a new game
  board?: { height: (task: Task) => number; draw: (round: Round) => ReactNode };
  over?: (round: Round, cardTop: number) => ReactNode; // above the board and the card
  onDone: () => void; // the last glyph is written; keep it stable
  onAgain: () => void; // after the last round: brings new `tasks`
  onLeave: () => void;
};

/**
 * The rounds of a game in which the child looks at a board, or listens, and writes a digit or a
 * letter. The writing card stays mounted for all of them, also in a new game, because it remembers
 * that a pen is in use: a hand that rests on it after "Dalje" or "Još jednom" must not draw.
 */
export function GameScreen({ tasks, board, over, onDone, onAgain, onLeave }: Props) {
  const { round, dispatch, onShown, allSaid, mayRepeat, takesInk } = useRound(tasks[0]);
  const { task, phase, glyph, shown, lines, inRow } = round;
  const drawing = useSharedValue(false);
  const penAt = useSharedValue<Point | null>(null);
  const done = phase === 'done';
  // Before the screen is drawn, so the old round is never seen with the new tasks. The first list
  // does nothing here: its round has not ended yet.
  useLayoutEffect(() => dispatch({ type: 'start', task: tasks[0] }), [tasks, dispatch]);
  const next = tasks.at(tasks.findIndex((one) => one.glyph === task.glyph) + 1);
  const played = done && next === undefined;
  useEffect(() => {
    if (played) onDone();
  }, [played, onDone]);
  const goOn = () => (next === undefined ? onLeave() : dispatch({ type: 'start', task: next }));

  const bubble = bubbleText(round);
  const cardTop = board ? BOARD.top + board.height(task) + GAP : CARD_ALONE.top;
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
      <View style={styles.bubble}>
        {/* Counting past five fills the bubble with words. */}
        <Text style={[styles.bubbleText, bubble.length > 30 && styles.smallBubbleText]}>
          {bubble}
        </Text>
      </View>
      <Pressable
        disabled={!task.sound}
        accessible={!!task.sound}
        accessibilityRole={task.sound ? 'button' : undefined}
        accessibilityLabel={task.sound && 'Poslušaj glas'}
        onPress={() => mayRepeat && dispatch({ type: 'again' })}
        style={styles.timo}
      >
        {/* Not the number on his chest: that is the answer. */}
        <Timo mood={moodOf(round)} letter="?" lookAt={penAt} />
      </Pressable>

      {board && <View style={styles.board}>{board.draw(round)}</View>}
      <LessonCanvas
        glyph={glyph}
        lesson={shown}
        place={placeOfHelp(round)}
        lines={inRow ? NO_LINES : lines}
        onLine={(line, card) => dispatch({ type: 'line', line, card })}
        takesInk={takesInk}
        showStroke={phase === 'replay' || phase === 'together'}
        onShown={onShown}
        drawing={drawing}
        penAt={penAt}
        style={[styles.card, { top: cardTop }]}
      />
      {over?.(round, cardTop)}
      {done && <SparkBurst from={board ? CARD_MIDDLE : CARD_ALONE.middle} />}
      {done && allSaid && (
        <View style={styles.next}>
          {played && <AgainButton onPress={onAgain} />}
          <NextButton onPress={goOn} />
        </View>
      )}
    </View>
  );
}

const NO_LINES: Point[][] = [];

/** While Timo draws after counting, the counted words stay. A sound is only heard, never shown. */
function bubbleText({ task, phase, counted, lit, say }: Round): string {
  const counts = phase === 'count' || phase === 'replay';
  if (counts && counted.length > 0) return readWords(counted.slice(0, lit));
  return voiceLines[say.find((id) => id !== task.sound) ?? task.ask].text;
}

function moodOf({ phase, shown }: Round): Mood {
  if (phase === 'done') return 'cheer';
  if (phase !== 'write') return 'show';
  return shown.misses > 0 ? 'encourage' : 'think';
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
  board: { position: 'absolute', left: BOARD.left, top: BOARD.top },
  card: {
    position: 'absolute',
    left: BOARD.left,
    width: BOARD.width,
    bottom: CARD_BOTTOM,
    borderRadius: 44,
    backgroundColor: '#FFFFFF',
  },
  next: { position: 'absolute', right: 76, bottom: 100, flexDirection: 'row', gap: 20 },
});
