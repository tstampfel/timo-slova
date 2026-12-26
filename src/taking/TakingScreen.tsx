import { useCallback, useEffect, useReducer } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ResultCard, ResultFrame, type ResultGameProps, useResultGame } from '../count/ResultGame';
import type { Taking } from '../engine/taking';
import { SparkBurst } from '../reward/SparkBurst';
import { Hills } from '../ui/Hills';
import { MINUS, mouseWay, TABLE, WRITING } from './layout';
import { bubbleLine, glowing, isEating, mayRemind, nextPlay, startPlay } from './play';
import { Mouse, Table } from './TakingDrawings';

// Colours from docs/design/Oduzimanje.dc.html, places from layout.ts.

const CARD_MIDDLE = {
  x: WRITING.left + WRITING.width / 2,
  y: WRITING.top + WRITING.height / 2,
};

/** The game "Miš i sir": see docs/ARCHITECTURE.md. */
export function TakingScreen(props: ResultGameProps<Taking>) {
  const [play, dispatch] = useReducer(nextPlay, props.tasks[0], startPlay);
  const { taking, tapped, taken, canWrite } = play;
  const start = useCallback((next: Taking) => dispatch({ type: 'start', taking: next }), []);
  const reminds = mayRemind(play);
  const game = useResultGame({ ...props, task: taking, play, reminds, dispatch, start });
  const { at, done, settled, away } = game;

  // After the background the way to the current piece takes its whole time again.
  const way = mouseWay(play);
  const walks = isEating(play) && !away;
  useEffect(() => {
    if (!walks) return;
    const arrival = setTimeout(() => dispatch({ type: 'arrived' }), way.ms);
    return () => clearTimeout(arrival);
  }, [walks, taken, way.ms]);

  return (
    <View style={styles.screen}>
      <Hills />
      <ResultFrame title="Miš i sir" bubble={bubbleLine(play)} {...game.frame}>
        <View style={styles.table}>
          <Table
            count={taking.all}
            taken={taken}
            glowing={glowing(play)}
            onTap={tapped ? undefined : () => settled && dispatch({ type: 'tap' })}
          />
        </View>
        {canWrite && (
          <Text style={[styles.minus, taking.all > 9 && styles.longMinus]}>
            {`${taking.all} − ${taking.eaten}`}
          </Text>
        )}
        <ResultCard {...game.card} style={[styles.card, !canWrite && styles.hidden]} />
        {/* Each round has its own mouse, so it comes from outside again. */}
        <Mouse key={at} way={way} full={done} />
        {done && <SparkBurst from={CARD_MIDDLE} />}
      </ResultFrame>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#BFE4F2' },
  table: { position: 'absolute', ...TABLE },
  minus: {
    position: 'absolute',
    ...MINUS,
    fontFamily: 'Baloo2_700Bold',
    fontSize: 88,
    lineHeight: 140,
    textAlign: 'center',
    color: '#12304A',
  },
  longMinus: { fontSize: 56 },
  card: { position: 'absolute', ...WRITING },
  hidden: { opacity: 0 },
});
