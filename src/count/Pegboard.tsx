import { Canvas, Circle, Group } from '@shopify/react-native-skia';
import { useCallback, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';

import { pegCount } from '../engine/counting';
import type { Point } from '../types';
import { Cog } from './Cog';
import { pegAt, pegCentres } from './layout';
import { useFingers } from './useFingers';

const WIDTH = 792;
const BORDER = 6;

type Props = {
  value: number;
  height: number;
  cogs: number[]; // the pegs that hold a cog
  lit?: number; // only this many cogs are yellow; without it all of them
  onTap: (peg: number) => void; // keep it stable, see useFingers
};

/** Five pegs in one row, or ten in two. */
export function Pegboard({ value, height, cogs, lit = cogs.length, onTap }: Props) {
  const count = pegCount(value);
  const inside = useMemo(
    () => ({ width: WIDTH - 2 * BORDER, height: height - 2 * BORDER }),
    [height],
  );

  const down = useCallback(
    (touch: Point) => onTap(pegAt(touch, count, inside)),
    [count, inside, onTap],
  );
  const gesture = useFingers({ down });

  return (
    <View style={[styles.board, { height }]}>
      <GestureDetector gesture={gesture}>
        <Canvas style={inside}>
          {pegCentres(count, inside).map(({ x, y }, peg) => (
            <Group key={peg} transform={[{ translateX: x }, { translateY: y }]}>
              <Circle r={52} color="#34495A" />
              <Circle r={9} color="#8FA6B5" />
              {cogs.includes(peg) && (
                <Cog color={cogs.indexOf(peg) < lit ? '#FFC533' : '#D3DEE4'} />
              )}
            </Group>
          ))}
        </Canvas>
      </GestureDetector>
    </View>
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
