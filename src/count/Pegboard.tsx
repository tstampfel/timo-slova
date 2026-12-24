import { Canvas, Circle, Group, Path } from '@shopify/react-native-skia';
import { StyleSheet, View } from 'react-native';

import { pegCount } from '../engine/counting';

const WIDTH = 792;
const BORDER = 6;
const PEGS_PER_ROW = 5;
const COG =
  'M31.4 -6.4 L41.7 -4.7 L41.7 4.7 L31.4 6.4 L29.1 13.3 L36.5 20.7 L31.0 28.4 L21.6 23.6 L15.8 27.8 L17.4 38.2 L8.4 41.2 L3.6 31.8 L-3.6 31.8 L-8.4 41.2 L-17.4 38.2 L-15.8 27.8 L-21.6 23.6 L-31.0 28.4 L-36.5 20.7 L-29.1 13.3 L-31.4 6.4 L-41.7 4.7 L-41.7 -4.7 L-31.4 -6.4 L-29.1 -13.3 L-36.5 -20.7 L-31.0 -28.4 L-21.6 -23.6 L-15.8 -27.8 L-17.4 -38.2 L-8.4 -41.2 L-3.6 -31.8 L3.6 -31.8 L8.4 -41.2 L17.4 -38.2 L15.8 -27.8 L21.6 -23.6 L31.0 -28.4 L36.5 -20.7 L29.1 -13.3 Z';

type Props = {
  value: number;
  height: number;
  cogs: number[]; // the pegs that hold a cog
  onTap: (peg: number) => void;
};

/** Five pegs in one row, or ten in two. */
export function Pegboard({ value, height, cogs, onTap }: Props) {
  const pegs = Array.from({ length: pegCount(value) }, (_, peg) => peg);
  const cell = {
    width: (WIDTH - 2 * BORDER) / PEGS_PER_ROW,
    height: (height - 2 * BORDER) / (pegs.length / PEGS_PER_ROW),
  };

  return (
    <View style={[styles.board, { height }]}>
      <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
        {pegs.map((peg) => (
          <Group
            key={peg}
            transform={[
              { translateX: ((peg % PEGS_PER_ROW) + 0.5) * cell.width },
              { translateY: (Math.floor(peg / PEGS_PER_ROW) + 0.5) * cell.height },
            ]}
          >
            <Circle r={52} color="#34495A" />
            <Circle r={9} color="#8FA6B5" />
            {cogs.includes(peg) && <Cog />}
          </Group>
        ))}
      </Canvas>
      {/* The whole cell around a peg can be tapped. Touch start and not a Pressable: only one
          Pressable at a time reacts, so a second finger or hand would be lost. */}
      {pegs.map((peg) => (
        <View key={peg} style={cell} onTouchStart={() => onTap(peg)} />
      ))}
    </View>
  );
}

function Cog() {
  return (
    <>
      <Path path={COG} color="#FFC533" />
      <Path path={COG} color="#12304A" style="stroke" strokeWidth={4} strokeJoin="round" />
      <Circle r={10} color="#12304A" />
    </>
  );
}

const styles = StyleSheet.create({
  board: {
    width: WIDTH,
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderWidth: BORDER,
    borderRadius: 36,
    borderColor: '#34495A',
    backgroundColor: '#C3D0D8',
  },
});
