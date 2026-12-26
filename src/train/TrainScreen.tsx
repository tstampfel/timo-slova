import { useCallback, useEffect, useReducer } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { voiceLines } from '../../content/voice-lines';
import { ResultCard, type ResultGameProps, useResultGame } from '../count/ResultGame';
import type { Train } from '../engine/numberTrain';
import { SparkBurst } from '../reward/SparkBurst';
import { Timo } from '../timo/Timo';
import { AgainButton } from '../ui/AgainButton';
import { Hills } from '../ui/Hills';
import { HOUSE, Icon } from '../ui/Icon';
import { LOUDSPEAKER } from '../ui/ListenButton';
import { BUBBLE, plateCentre, SPEAKER, WRITING } from './layout';
import { NumberTrain, Rails, ROLL_MS } from './NumberTrain';
import { bubbleLine, litNumbers, mayLeave, mayRemind, nextPlay, startPlay } from './play';

type Props = Omit<ResultGameProps<Train>, 'onRight'>;

/** The game "Vlak do 20": see docs/ARCHITECTURE.md. */
export function TrainScreen(props: Props) {
  const { tasks, onAgain, onLeave } = props;
  const [play, dispatch] = useReducer(nextPlay, tasks[0], startPlay);
  const { train, stage, before, round } = play;
  const start = useCallback((next: Train) => dispatch({ type: 'start', train: next }), []);
  const { at, done, allSaid, away, frame, card } = useResultGame({
    ...props,
    task: train,
    play: { ...play, canWrite: stage === 'stands' },
    reminds: mayRemind(play),
    dispatch,
    start,
    onRight: saveNothing,
  });

  const praised = done && allSaid;
  useEffect(() => {
    if (praised) dispatch({ type: 'leave' });
  }, [praised]);
  // After the background the way takes its whole time again.
  const rollMs = !away && (stage === 'comes' || stage === 'leaves') ? ROLL_MS[stage] : undefined;
  useEffect(() => {
    if (rollMs === undefined) return;
    const arrival = setTimeout(() => dispatch({ type: 'rolled' }), rollMs);
    return () => clearTimeout(arrival);
  }, [rollMs]);
  const next = tasks.at(at + 1);
  const gone = stage === 'gone';
  useEffect(() => {
    if (gone && next) start(next);
  }, [gone, next, start]);
  const over = gone && !next;

  const bubble = bubbleLine(play);
  const { glyph, lines, inRow, phase } = round;
  return (
    <View style={styles.screen}>
      <Hills />
      <Rails />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Natrag na igre"
        onPress={onLeave}
        style={styles.home}
      >
        <Icon paths={[HOUSE]} size={38} color="#12304A" />
      </Pressable>
      <Text accessibilityRole="header" style={styles.title}>
        Vlak do 20
      </Text>
      {bubble && (
        <View style={styles.bubble}>
          <Text style={styles.bubbleText}>{voiceLines[bubble].text}</Text>
        </View>
      )}
      <View style={styles.timo}>
        {/* Not the number on his chest: that is the answer. */}
        <Timo mood={frame.mood} letter="?" lookAt={frame.penAt} />
      </View>

      <ResultCard {...card} style={[styles.card, over && styles.hidden]} />
      {stage === 'stands' && phase === 'write' && allSaid && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Poslušaj opet"
          onPress={() => dispatch({ type: 'again' })}
          style={styles.speaker}
        >
          <Icon paths={LOUDSPEAKER} size={56} color="#FFFFFF" />
        </Pressable>
      )}
      <NumberTrain
        key={at} // each train comes from outside
        train={train}
        stage={stage}
        lit={litNumbers(play)}
        written={inRow ? { glyph, before, lines } : undefined}
        onTap={mayLeave(play) ? () => dispatch({ type: 'leave' }) : undefined}
      />
      {done && stage === 'stands' && (
        <SparkBurst from={plateCentre(train.row.indexOf(train.missing))} />
      )}
      {over && (
        <View style={styles.again}>
          <AgainButton onPress={onAgain} />
        </View>
      )}
    </View>
  );
}

const saveNothing = () => {}; // only that the game was played is saved

const text = { fontFamily: 'Baloo2_700Bold', color: '#12304A' };

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden', backgroundColor: '#BFE4F2' },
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
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  bubbleText: { ...text, fontSize: 34, lineHeight: 40, textAlign: 'center' },
  // His raised claws reach past this box, so nothing here may clip.
  timo: { position: 'absolute', left: 100, top: 436, width: 230 },
  card: { position: 'absolute', ...WRITING },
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
  again: { position: 'absolute', left: SPEAKER.left, top: SPEAKER.top }, // of the same size
});
