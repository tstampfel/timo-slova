import { Canvas, Group } from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { useSharedValue, withTiming } from 'react-native-reanimated';

import { WORLDS } from '../map/lettersMap';
import { BODY_COLORS } from '../robot/drawings';
import { partsOf } from '../robot/parts';
import { RobotFriend } from '../robot/RobotFriend';
import { ARM_UP } from '../wake/motion';
import { ROBOTS } from './layout';

/** The blue and the pink robot of docs/design/TkoImaVise.dc.html. Their balls have their colours. */
export const FRIENDS = { left: WORLDS[1], right: WORLDS[5] };
export const COLORS = {
  left: BODY_COLORS[FRIENDS.left.name],
  right: BODY_COLORS[FRIENDS.right.name],
};

/** A robot below its balls. It raises an arm when the child has found it. */
export function Friend({ side, found }: { side: 'left' | 'right'; found: boolean }) {
  const arm = useSharedValue(0);
  useEffect(() => arm.set(withTiming(found ? ARM_UP : 0, { duration: 300 })), [found, arm]);
  const world = FRIENDS[side];
  const { xs, y, scale } = ROBOTS;
  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Group transform={[{ translateX: xs[side] }, { translateY: y }, { scale }]}>
        <RobotFriend world={world} parts={partsOf(world)} awake arm={arm} />
      </Group>
    </Canvas>
  );
}
