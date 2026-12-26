import { type ComponentProps, type ReactNode, useEffect, useLayoutEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { type SharedValue, useSharedValue } from 'react-native-reanimated';

import { voiceLines } from '../../content/voice-lines';
import { LessonCanvas } from '../canvas/LessonCanvas';
import { placeOfHelp } from '../lesson/scene';
import { Timo } from '../timo/Timo';
import type { Mood, Point } from '../types';
import { AgainButton } from '../ui/AgainButton';
import { BubbleText } from '../ui/BubbleText';
import { HOUSE, Icon } from '../ui/Icon';
import { NextButton } from '../ui/NextButton';
import { useAway } from '../voice/useAway';
import type { WritingEvent, Written } from './result';
import { useRoundPlay } from './useRound';

// What the screens of "Stroj za zbrajanje", "Miš i sir" and "Autobus" share.

const REMIND_MS = 8000; // without a tap, after Timo has finished talking or counting

export type ResultGameProps<Task> = {
  tasks: Task[]; // one for each round; a new list is a new game
  onRight: (task: Task) => void; // written without seeing the answer; keep it stable
  onDone: () => void; // the last result is written; keep it stable
  onAgain: () => void; // after the last round: brings new `tasks`
  onLeave: () => void;
};

type Playing<Task> = Omit<ResultGameProps<Task>, 'onRight'> & {
  onRight?: ResultGameProps<Task>['onRight']; // only for a game with steps
  task: Task; // the one of `tasks` that is played now
  play: Written & { canWrite: boolean };
  reminds: boolean; // Timo may say once more what to do
  dispatch: (event: WritingEvent | { type: 'remind' }) => void;
  start: (task: Task) => void; // the next round; keep it stable
};

/** Runs the rounds. Give `frame` to ResultFrame and `card` to ResultCard. */
export function useResultGame<Task extends object>({
  tasks,
  task,
  play,
  reminds,
  dispatch,
  start,
  onRight,
  onDone,
  onAgain,
  onLeave,
}: Playing<Task>) {
  const { round, canWrite, helped } = play;
  const { onShown, settled, allSaid, takesInk } = useRoundPlay(round, dispatch, task);
  const penAt = useSharedValue<Point | null>(null);
  const done = round.phase === 'done';

  // Before the screen is drawn, so the old round is never seen in a new game. The first list does
  // nothing here: its round has not ended yet.
  useLayoutEffect(() => start(tasks[0]), [tasks, start]);
  const at = tasks.indexOf(task);
  const next = tasks.at(at + 1);
  const played = done && next === undefined;
  useEffect(() => {
    if (played) onDone();
  }, [played, onDone]);
  const right = done && !helped;
  useEffect(() => {
    if (right) onRight?.(task);
  }, [right, task, onRight]);

  // When he has nothing to say, there is nothing to wait for.
  const away = useAway();
  const waits = !away && (allSaid || round.say.length === 0) && reminds;
  useEffect(() => {
    if (!waits) return;
    const quiet = setTimeout(() => dispatch({ type: 'remind' }), REMIND_MS);
    return () => clearTimeout(quiet);
  }, [waits, dispatch]);

  return {
    at,
    done,
    settled,
    allSaid,
    away,
    frame: {
      mood: moodOf(play),
      penAt,
      onLeave,
      onNext: done && allSaid ? () => (next === undefined ? onLeave() : start(next)) : undefined,
      onAgain: played ? onAgain : undefined,
    },
    card: { play, takesInk: takesInk && canWrite, onShown, dispatch, penAt },
  };
}

function moodOf({ canWrite, round: { phase, shown } }: Playing<never>['play']): Mood {
  if (phase === 'done') return 'cheer';
  if (phase !== 'write') return 'show';
  return canWrite && shown.misses > 0 ? 'encourage' : 'think';
}

type FrameProps = {
  title: string;
  bubble?: string; // a voice line ID; without it Timo has no bubble
  mood: Mood;
  penAt: SharedValue<Point | null>;
  onLeave: () => void;
  onNext?: () => void; // the round is over
  onAgain?: () => void; // the game is over
  children: ReactNode; // what belongs to the game, below the buttons
};

/** The house, the title, Timo with his bubble, and the buttons at the end of a round. */
export function ResultFrame({
  title,
  bubble,
  mood,
  penAt,
  onLeave,
  onNext,
  onAgain,
  children,
}: FrameProps) {
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Natrag na igre"
        onPress={onLeave}
        style={styles.home}
      >
        <Icon paths={[HOUSE]} size={38} color="#12304A" />
      </Pressable>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      {bubble && (
        <View style={styles.bubble}>
          <BubbleText style={styles.bubbleText} text={voiceLines[bubble].text} />
        </View>
      )}
      <View style={styles.timo}>
        {/* Not the number on his chest: that is the answer. */}
        <Timo mood={mood} letter="?" lookAt={penAt} />
      </View>
      {children}
      {onNext && (
        <View style={styles.next}>
          {onAgain && <AgainButton onPress={onAgain} />}
          <NextButton onPress={onNext} />
        </View>
      )}
    </>
  );
}

type CardProps = {
  play: Written;
  takesInk: boolean;
  onShown: () => void;
  dispatch: (event: WritingEvent) => void;
  penAt: SharedValue<Point | null>;
  style: ComponentProps<typeof LessonCanvas>['style']; // its place; the size is RESULT_CARD
};

/**
 * The card for the result. Keep it mounted for all rounds, also in a new game, because it remembers
 * that a pen is in use: a hand that rests on it must not draw.
 */
export function ResultCard({ play, takesInk, onShown, dispatch, penAt, style }: CardProps) {
  const { round, before } = play;
  const { phase, glyph, shown, lines, inRow } = round;
  const drawing = useSharedValue(false);
  return (
    <LessonCanvas
      glyph={glyph}
      lesson={shown}
      place={placeOfHelp(round)}
      lines={inRow ? NO_LINES : before.length > 0 ? [...before, ...lines] : lines}
      onLine={(line, card) => dispatch({ type: 'line', line, card })}
      takesInk={takesInk}
      showStroke={phase === 'replay' || phase === 'together'}
      onShown={onShown}
      drawing={drawing}
      penAt={penAt}
      style={[styles.card, style]}
    />
  );
}

const NO_LINES: Point[][] = [];

const text = { fontFamily: 'Baloo2_700Bold', color: '#12304A' };

const styles = StyleSheet.create({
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
  // As high as the round arrow, so "Dalje" stays at its place when that comes.
  next: {
    position: 'absolute',
    right: 32,
    top: 16,
    height: 96,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
  },
  card: { borderRadius: 36, overflow: 'hidden', backgroundColor: '#FFFFFF' },
});
