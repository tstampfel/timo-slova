import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';

import { voiceLines } from '../../content/voice-lines';
import { LessonCanvas } from '../canvas/LessonCanvas';
import type { Round } from '../count/round';
import type { Task } from '../count/tasks';
import { useRound } from '../count/useRound';
import { placeOfHelp } from '../lesson/scene';
import { SparkBurst } from '../reward/SparkBurst';
import { Timo } from '../timo/Timo';
import type { Mood, Point, Word } from '../types';
import { AgainButton } from '../ui/AgainButton';
import { BubbleText } from '../ui/BubbleText';
import { HOUSE, Icon } from '../ui/Icon';
import { LOUDSPEAKER } from '../ui/ListenButton';
import { useAway } from '../voice/useAway';
import { Door, Surprise, type Written } from './Door';
import { AGAIN, BUBBLE, CARD, DOOR, FLOOR, LEAF, SPEAKER, TIMO } from './layout';
import { useOpening } from './useOpening';

const REMIND_MS = 8000; // without a line, after Timo has asked

export type DoorGame = {
  tasks: Task[]; // one for each letter of the code, each with another glyph
  surprise: Word; // comes out of the door
};

type Props = {
  game: DoorGame; // a new object is a new game
  onDone: () => void; // the last letter is written; keep it stable
  onOut: (surprise: Word) => void; // it has come out of the door; keep it stable
  onAgain: () => void; // brings a new `game`
  onLeave: () => void;
};

/**
 * "Čarobna vrata": every letter written by its sound goes to the door, and the third one opens it.
 * As in GameScreen, the writing card stays mounted, also in a new game: it remembers the pen.
 */
export function MagicDoorScreen({ game, onDone, onOut, onAgain, onLeave }: Props) {
  const { tasks, surprise } = game;
  const [last, setLast] = useState<Task>(); // the task of the last letter, once the door may open
  const { round, dispatch, onShown, asked, allSaid, mayRepeat, takesInk } = useRound(
    tasks[0],
    last,
  );
  const { task, phase, glyph, shown, lines } = round;
  const drawing = useSharedValue(false);
  const penAt = useSharedValue<Point | null>(null);
  // Before the screen is drawn, so the old code is never seen in a new game.
  useLayoutEffect(() => dispatch({ type: 'start', task: tasks[0] }), [tasks, dispatch]);

  const next = tasks.at(tasks.indexOf(task) + 1);
  const done = phase === 'done';
  const played = done && next === undefined;
  useEffect(() => {
    if (played) onDone();
  }, [played, onDone]);
  useEffect(() => {
    if (done && allSaid && next) dispatch({ type: 'start', task: next });
  }, [done, allSaid, next, dispatch]);
  if (played && allSaid && last !== task) setLast(task);

  // The ink of a letter stays on the door when the card is empty again.
  const [written, setWritten] = useState<(Written & { task: Task })[]>([]);
  const code = written.filter((one) => tasks.includes(one.task));
  if (done && tasks.includes(task) && !code.some((one) => one.task === task)) {
    setWritten([...code, { task, glyph, lines }]);
  }

  const words = useMemo(() => [surprise.sound, 'bravo'], [surprise]);
  const stage = useOpening(words, last === task);
  const open = stage !== 'closed';
  const out = stage === 'out' || stage === 'over';
  useEffect(() => {
    if (out) onOut(surprise);
  }, [out, surprise, onOut]);

  // Nothing is written yet, so Timo says the sound once more, once for each letter.
  const away = useAway();
  const [reminded, setReminded] = useState<Task>();
  const waits =
    !away &&
    phase === 'write' &&
    allSaid &&
    reminded !== task &&
    lines.length === 0 &&
    shown.misses === 0;
  useEffect(() => {
    if (!waits) return;
    const quiet = setTimeout(() => {
      setReminded(task);
      dispatch({ type: 'again' });
    }, REMIND_MS);
    return () => clearTimeout(quiet);
  }, [waits, task, dispatch]);

  return (
    <View style={styles.screen}>
      <View style={styles.floor} />
      <Door code={code} open={open} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Natrag na igre"
        onPress={onLeave}
        style={styles.home}
      >
        <Icon paths={[HOUSE]} size={38} color="#12304A" />
      </Pressable>
      <Text accessibilityRole="header" style={styles.title}>
        Čarobna vrata
      </Text>
      {(!open || out) && (
        <View style={styles.bubble}>
          <BubbleText
            style={styles.bubbleText}
            text={out ? words.map((id) => voiceLines[id].text).join(' ') : bubbleText(round)}
          />
        </View>
      )}
      <View style={styles.timo}>
        {/* Not the letter on his chest: that is the answer. */}
        <Timo mood={open ? 'cheer' : moodOf(round)} letter="?" lookAt={penAt} />
      </View>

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
        style={[styles.card, open && styles.hidden]}
      />
      {phase === 'write' && asked && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Poslušaj opet"
          onPress={() => mayRepeat && dispatch({ type: 'again' })}
          style={styles.speaker}
        >
          <Icon paths={LOUDSPEAKER} size={56} color="#FFFFFF" />
        </Pressable>
      )}

      {out && <SparkBurst from={MIDDLE_OF_DOOR} />}
      {out && <Surprise word={surprise.id} />}
      {stage === 'over' && (
        <View style={styles.again}>
          <AgainButton onPress={onAgain} />
        </View>
      )}
    </View>
  );
}

const MIDDLE_OF_DOOR = { x: DOOR.left + DOOR.width / 2, y: LEAF.top + LEAF.height / 2 };

/** The sound is only heard, never shown. */
function bubbleText({ task, say }: Round): string {
  return voiceLines[say.find((id) => id !== task.sound) ?? task.ask].text;
}

function moodOf({ phase, shown }: Round): Mood {
  if (phase === 'done') return 'cheer';
  if (phase !== 'write') return 'show';
  return shown.misses > 0 ? 'encourage' : 'think';
}

const text = { fontFamily: 'Baloo2_700Bold', color: '#12304A' };

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden', backgroundColor: '#C9B3E3' },
  floor: {
    position: 'absolute',
    top: FLOOR,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#8A5A2B',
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
  title: { ...text, position: 'absolute', left: 132, top: 26, fontSize: 52, lineHeight: 66 },
  bubble: {
    position: 'absolute',
    ...BUBBLE,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
  },
  bubbleText: { ...text, fontSize: 34, lineHeight: 40, textAlign: 'center' },
  // His raised claws reach past this box, so nothing here may clip.
  timo: { position: 'absolute', ...TIMO },
  card: { position: 'absolute', ...CARD, borderRadius: 36, backgroundColor: '#FFFFFF' },
  hidden: { opacity: 0 },
  speaker: {
    position: 'absolute',
    left: SPEAKER.left,
    top: SPEAKER.top,
    width: SPEAKER.side,
    height: SPEAKER.side,
    borderRadius: SPEAKER.side / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#12304A',
  },
  again: { position: 'absolute', ...AGAIN },
});
