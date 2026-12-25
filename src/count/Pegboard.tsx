import { Canvas, Circle, Group, Path } from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  GestureDetector,
  GestureStateManager,
  type ManualGestureConfig,
  useManualGesture,
} from 'react-native-gesture-handler';

import { pegCount } from '../engine/counting';
import { pegAt, pegCentres } from './layout';

const WIDTH = 792;
const BORDER = 6;
const COG =
  'M31.4 -6.4 L41.7 -4.7 L41.7 4.7 L31.4 6.4 L29.1 13.3 L36.5 20.7 L31.0 28.4 L21.6 23.6 L15.8 27.8 L17.4 38.2 L8.4 41.2 L3.6 31.8 L-3.6 31.8 L-8.4 41.2 L-17.4 38.2 L-15.8 27.8 L-21.6 23.6 L-31.0 28.4 L-36.5 20.7 L-29.1 13.3 L-31.4 6.4 L-41.7 4.7 L-41.7 -4.7 L-31.4 -6.4 L-29.1 -13.3 L-36.5 -20.7 L-31.0 -28.4 L-21.6 -23.6 L-15.8 -27.8 L-17.4 -38.2 L-8.4 -41.2 L-3.6 -31.8 L3.6 -31.8 L8.4 -41.2 L17.4 -38.2 L15.8 -27.8 L21.6 -23.6 L31.0 -28.4 L36.5 -20.7 L29.1 -13.3 Z';

type Props = {
  value: number;
  height: number;
  cogs: number[]; // the pegs that hold a cog
  lit?: number; // only this many cogs are yellow; without it all of them
  onTap: (peg: number) => void; // keep it stable, see the gesture config
};

/** Five pegs in one row, or ten in two. */
export function Pegboard({ value, height, cogs, lit = cogs.length, onTap }: Props) {
  const count = pegCount(value);
  const inside = useMemo(
    () => ({ width: WIDTH - 2 * BORDER, height: height - 2 * BORDER }),
    [height],
  );

  // Not a Pressable or onTouchStart: React Native sends every finger to the view under the first
  // one, so a second finger or hand would be lost.
  // Memoized, because a new config is sent to Android, and a finger landing just then may be lost.
  const config = useMemo<ManualGestureConfig>(
    () => ({
      runOnJS: true,
      onTouchesDown: ({ changedTouches }) => {
        for (const touch of changedTouches) onTap(pegAt(touch, count, inside));
      },
      onTouchesUp: ({ numberOfTouches, handlerTag }) => {
        if (numberOfTouches === 0) GestureStateManager.fail(handlerTag);
      },
    }),
    [count, inside, onTap],
  );
  const gesture = useManualGesture(config);

  return (
    <View style={[styles.board, { height }]}>
      <GestureDetector gesture={gesture}>
        <Canvas style={inside}>
          {pegCentres(count, inside).map(({ x, y }, peg) => (
            <Group key={peg} transform={[{ translateX: x }, { translateY: y }]}>
              <Circle r={52} color="#34495A" />
              <Circle r={9} color="#8FA6B5" />
              {cogs.includes(peg) && <Cog lit={cogs.indexOf(peg) < lit} />}
            </Group>
          ))}
        </Canvas>
      </GestureDetector>
    </View>
  );
}

function Cog({ lit }: { lit: boolean }) {
  return (
    <>
      <Path path={COG} color={lit ? '#FFC533' : '#D3DEE4'} />
      <Path path={COG} color="#12304A" style="stroke" strokeWidth={4} strokeJoin="round" />
      <Circle r={10} color="#12304A" />
    </>
  );
}

const styles = StyleSheet.create({
  board: {
    width: WIDTH,
    borderWidth: BORDER,
    borderRadius: 36,
    borderColor: '#34495A',
    backgroundColor: '#C3D0D8',
  },
});
