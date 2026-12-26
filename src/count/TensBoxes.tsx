import { Canvas, Group, RoundedRect } from '@shopify/react-native-skia';
import { useCallback } from 'react';
import { StyleSheet } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';

import { restOf } from '../engine/tens';
import type { Point } from '../types';
import { Cog } from './Cog';
import { BOXES, COG_SCALE, cogsIn, restCogAt, TENS } from './tensLayout';
import { useFingers } from './useFingers';

const PALE = '#D3DEE4';
const YELLOW = '#FFC533';

type Props = {
  value: number;
  tapped: number[]; // the cogs beside the full box that are counted
  onTap: (cog: number) => void; // keep it stable, see useFingers
};

/** A full box of ten, and beside it the other cogs, or for 20 a second box. */
export function TensBoxes({ value, tapped, onTap }: Props) {
  const down = useCallback(
    (touch: Point) => {
      const cog = restCogAt(touch, value);
      if (cog !== undefined) onTap(cog);
    },
    [value, onTap],
  );
  const gesture = useFingers(down);
  const second = value === 20;

  return (
    <GestureDetector gesture={gesture}>
      <Canvas style={styles.canvas}>
        <Box side="ten" />
        {second && <Box side="rest" />}
        {cogsIn(BOXES.ten, 10).map((at, i) => (
          <SmallCog key={i} at={at} color={YELLOW} />
        ))}
        {cogsIn(BOXES.rest, restOf(value)).map((at, i) => (
          <SmallCog
            key={i}
            at={at}
            color={tapped.includes(i) ? (second ? YELLOW : '#F0563F') : PALE}
          />
        ))}
      </Canvas>
    </GestureDetector>
  );
}

function Box({ side }: { side: keyof typeof BOXES }) {
  const { x, y, width, height } = BOXES[side];
  const frame = { x: x + 3, y: y + 3, width: width - 6, height: height - 6, r: 28 };
  return (
    <>
      <RoundedRect {...frame} color="#FFF1C4" />
      <RoundedRect {...frame} color="#34495A" style="stroke" strokeWidth={6} />
    </>
  );
}

function SmallCog({ at: { x, y }, color }: { at: Point; color: string }) {
  return (
    <Group transform={[{ translateX: x }, { translateY: y }, { scale: COG_SCALE }]}>
      <Cog color={color} />
    </Group>
  );
}

const styles = StyleSheet.create({
  canvas: { width: TENS.width, height: TENS.height },
});
