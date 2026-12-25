import { Canvas, Group, Path } from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { useDerivedValue, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { inkPath } from '../reward/RewardDrawings';
import type { Point } from '../types';

const UNITS = { x: 0, y: 0, width: 100, height: 100 };
const CARD_INK = 6.8; // in units, as on the card
export const ROW_INK = 9; // on the screen; thicker for its size than on the card, so it stays easy to see
const WAIT_MS = 200; // the child sees the finished digit on the card first

/** Where units 0-100 are on the screen. */
export type Square = { left: number; top: number; side: number };

type Props = { lines: Point[][]; from: Square; to: Square; ms: number };

/**
 * The digit as the child wrote it, on its way from the card to its row, where it stays. With reduced
 * motion it is there at once.
 */
export function MovingDigit({ lines, from, to, ms }: Props) {
  const way = useSharedValue(0);
  useEffect(() => {
    way.set(withDelay(WAIT_MS, withTiming(1, { duration: ms - WAIT_MS })));
  }, [way, ms]);

  const transform = useDerivedValue(() => {
    const at = (start: number, end: number) => start + (end - start) * way.get();
    return [
      { translateX: at(from.left, to.left) },
      { translateY: at(from.top, to.top) },
      { scale: at(from.side, to.side) / 100 },
    ];
  });
  const rowInk = (ROW_INK / to.side) * 100;
  const strokeWidth = useDerivedValue(() => CARD_INK + (rowInk - CARD_INK) * way.get());

  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Group transform={transform}>
        <Path
          path={lines.map((line) => inkPath(line, UNITS)).join(' ')}
          color="#1F8A6D"
          style="stroke"
          strokeCap="round"
          strokeJoin="round"
          strokeWidth={strokeWidth}
        />
      </Group>
    </Canvas>
  );
}
