import { useCallback, useEffect, useReducer } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { ResultCard, ResultFrame, type ResultGameProps, useResultGame } from '../count/ResultGame';
import type { Sum } from '../engine/adding';
import { SparkBurst } from '../reward/SparkBurst';
import { CogRow, Funnel, Machine, Pile, Shutter } from './AddingDrawings';
import { BODY, COG_ROW, FUNNEL, PILE, WRITING } from './layout';
import { bubbleLine, cogsIn, mayRemind, nextPlay, type Side, startPlay } from './play';

// Colours from docs/design/Zbrajanje.dc.html, places from layout.ts.

const SIDES: Side[] = ['first', 'second'];
const CARD_MIDDLE = {
  x: WRITING.left + WRITING.width / 2,
  y: WRITING.top + WRITING.height / 2,
};
const RATTLE = { by: 7, ms: 60, times: 10 };

/** The game "Stroj za zbrajanje": see docs/ARCHITECTURE.md. */
export function AddingScreen(props: ResultGameProps<Sum>) {
  const [play, dispatch] = useReducer(nextPlay, props.tasks[0], startPlay);
  const { sum, tapped, canWrite, missed } = play;
  const { phase, lit } = play.round;
  const start = useCallback((next: Sum) => dispatch({ type: 'start', sum: next }), []);
  const reminds = mayRemind(play);
  const game = useResultGame({ ...props, task: sum, play, reminds, dispatch, start });
  const { at, done, settled } = game;

  const inside = cogsIn(play);
  return (
    <View style={styles.screen}>
      <View style={styles.floor} />
      <ResultFrame title="Stroj za zbrajanje" bubble={bubbleLine(play)} {...game.frame}>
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
          <ResultCard {...game.card} style={styles.card} />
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
      </ResultFrame>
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
});
