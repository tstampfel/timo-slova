import { Canvas, Group, Path } from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
} from 'react-native-reanimated';

import type { World } from '../map/lettersMap';
import { box } from '../reward/pictures';
import { partsOf } from '../robot/parts';
import { RobotFriend } from '../robot/RobotFriend';
import { useClock } from '../ui/useClock';
import { ARM_UP } from '../wake/motion';
import { ROBOT_AT, TILE } from './layout';
import { EAT_MS, hopAt, mouthAt } from './motion';

// The hungry face covers the smile of the robot. From docs/design/GladniRobot.dc.html.

export const HungryEyes = () => (
  <>
    <Path path={box(-56, -124, 112, 78, 18)} color="#12304A" />
    <Path
      path="M-36 -104h20M16 -104h20"
      style="stroke"
      strokeWidth={8}
      strokeCap="round"
      color="#7FE3D0"
    />
  </>
);
export const OpenMouth = () => <Path path={box(-40, -88, 80, 36, 16)} color="#E5533D" />;
const MOUTH_MIDDLE = { x: 0, y: -70 };

type Props = {
  world: World;
  letter: string; // in its raised hand
  eating: boolean; // from the moment the picture begins to fly
  full: boolean; // it has eaten in the last round
};

/** The robot friend: hungry with an open mouth, then it chews and laughs. */
export function HungryRobot({ world, letter, eating, full }: Props) {
  const { ms, still } = useClock(eating);
  useEffect(() => {
    if (!eating) ms.set(0); // hungry again
  }, [eating, ms]);
  const laughed = full || (still && eating);
  const time = useDerivedValue(() => (laughed ? EAT_MS : ms.get()));

  const hop = useAnimatedStyle(() => ({ transform: [{ translateY: hopAt(time.get()) }] }));
  const hungry = useDerivedValue(() => (mouthAt(time.get()) > 0 ? 1 : 0));
  const mouth = useDerivedValue(() => [{ scaleY: mouthAt(time.get()) }]);
  const arm = useSharedValue(ARM_UP);
  return (
    <Animated.View style={[StyleSheet.absoluteFill, hop]} pointerEvents="none">
      <Canvas style={StyleSheet.absoluteFill}>
        <Group transform={[{ translateX: ROBOT_AT.x }, { translateY: ROBOT_AT.y }]}>
          <RobotFriend world={world} parts={partsOf(world)} awake arm={arm} />
          <Group opacity={hungry}>
            <HungryEyes />
            <Group transform={mouth} origin={MOUTH_MIDDLE}>
              <OpenMouth />
            </Group>
          </Group>
        </Group>
      </Canvas>
      <View style={styles.tile}>
        <Text style={styles.letter}>{letter}</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  tile: {
    position: 'absolute',
    left: TILE.left,
    top: TILE.top,
    width: TILE.size,
    height: TILE.size,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFC533',
  },
  letter: { fontFamily: 'Baloo2_700Bold', fontSize: 80, lineHeight: 104, color: '#12304A' },
});
