import { useCallback, useEffect, useReducer } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ResultCard, ResultFrame, type ResultGameProps, useResultGame } from '../count/ResultGame';
import type { Stop } from '../engine/bus';
import { SparkBurst } from '../reward/SparkBurst';
import { Icon } from '../ui/Icon';
import { Bus, Passenger, Place, Road, Sea, Sign, useWay } from './BusDrawings';
import { DRIVE_MS, seatAt, SUM, waitingAt, WALK_MS, WRITING } from './layout';
import {
  bubbleLine,
  glowing,
  inside,
  mayRemind,
  nextPlay,
  outside,
  type Outside,
  startPlay,
} from './play';

// Colours from docs/design/Autobus.dc.html, places from layout.ts.

const CARD_MIDDLE = {
  x: WRITING.left + WRITING.width / 2,
  y: WRITING.top + WRITING.height / 2,
};

/** The game "Autobus": see docs/ARCHITECTURE.md. */
export function BusScreen(props: Omit<ResultGameProps<Stop>, 'onRight'>) {
  const { tasks } = props;
  const [play, dispatch] = useReducer(nextPlay, tasks[0], startPlay);
  const { stop, stage, walked } = play;
  const canWrite = stage === 'write';
  const start = useCallback((next: Stop) => dispatch({ type: 'start', stop: next }), []);
  const game = useResultGame({
    ...props,
    task: stop,
    play: { ...play, canWrite },
    reminds: mayRemind(play),
    dispatch,
    start,
  });
  const { at, done, away, allSaid, frame } = game;

  // After the background the current way takes its whole time again.
  const moves = !away && (stage === 'drive' || stage === 'walk' || stage === 'toSea');
  const ms = stage === 'walk' ? WALK_MS : DRIVE_MS;
  useEffect(() => {
    if (!moves) return;
    const arrival = setTimeout(() => dispatch({ type: 'over' }), ms);
    return () => clearTimeout(arrival);
  }, [moves, stop, stage, walked, ms]);
  const last = at === tasks.length - 1;
  const goesOn = allSaid && (stage === 'say' || (canWrite && done && last));
  useEffect(() => {
    if (goesOn) dispatch({ type: 'over' });
  }, [goesOn]);

  const atEnd = stage === 'toSea' || stage === 'sea';
  const way = useWay(atEnd ? tasks.length : at);
  return (
    <View style={styles.screen}>
      <Road way={way} />
      {atEnd && (
        <Place way={way} at={tasks.length}>
          <Sea />
        </Place>
      )}
      <Bus way={way} passengers={inside(play)} glowing={glowing(play)} waving={stage === 'sea'} />
      {/* The stop before is still there while the bus drives on. */}
      {tasks.map((one, i) =>
        i === at || i === at - 1 ? (
          <Place key={i} way={way} at={i}>
            <Sign />
            <AtStop stop={one} who={outside(i === at ? play : whenOver(one))} />
          </Place>
        ) : null,
      )}
      <ResultFrame
        title="Autobus"
        bubble={bubbleLine(play)}
        {...frame}
        onNext={last && stage !== 'sea' ? undefined : frame.onNext}
      >
        {stage !== 'drive' && !atEnd && <SumSign {...stop} />}
        <ResultCard {...game.card} style={[styles.card, !canWrite && styles.hidden]} />
        {canWrite && done && <SparkBurst from={CARD_MIDDLE} />}
      </ResultFrame>
    </View>
  );
}

/** A stop that the bus has left. */
const whenOver = (stop: Stop) => ({ stop, stage: 'write', walked: Math.abs(stop.change) }) as const;

function AtStop({ stop: { change }, who }: { stop: Stop; who: Outside[] }) {
  return who.map(({ passenger, place, walks }) => {
    const [seat, waiting] = [seatAt(passenger), waitingAt(place)];
    const [from, to] = change > 0 ? [waiting, seat] : [seat, waiting];
    return <Passenger key={place} {...{ passenger, from, to, walks }} />;
  });
}

const PLUS = '#1F8A6D';
const MINUS = '#D2402B';
// The bracket is the bus. The door is on its right, as on the screen.
const DOORWAY = 'M9 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4';
const IN = [DOORWAY, 'M14 17l-5-5 5-5', 'M9 12h12'];
const OUT = [DOORWAY, 'M16 17l5-5-5-5', 'M21 12H9'];

/** "4 + 1" in green with an arrow in, or "4 − 1" in red with an arrow out. */
function SumSign({ before, change }: Stop) {
  const plus = change > 0;
  const color = plus ? PLUS : MINUS;
  return (
    <View style={styles.sum}>
      <Text style={styles.sumText}>
        {before}
        <Text style={{ color }}>{` ${plus ? '+' : '−'} ${Math.abs(change)}`}</Text>
      </Text>
      <Icon key={color} paths={plus ? IN : OUT} size={76} color={color} />
    </View>
  );
}

const styles = StyleSheet.create({
  // Nothing of the next stop may be seen beside the screen.
  screen: { flex: 1, overflow: 'hidden', backgroundColor: '#BFE4F2' },
  sum: {
    position: 'absolute',
    ...SUM,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  sumText: { fontFamily: 'Baloo2_700Bold', fontSize: 68, lineHeight: 92, color: '#12304A' },
  card: { position: 'absolute', ...WRITING },
  hidden: { opacity: 0 },
});
