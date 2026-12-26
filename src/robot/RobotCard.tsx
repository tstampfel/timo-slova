import { Group } from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { ROBOT_CARD, ROBOT_COUNT, ROBOT_PEAK } from '../map/layout';
import type { World } from '../map/lettersMap';
import { StillCanvas } from '../ui/StillCanvas';
import { type PartName, partsOf } from './parts';
import { RobotFriend } from './RobotFriend';

type Props = {
  world: World;
  parts: PartName[];
  awake: boolean;
  waiting: boolean; // something waits in the workshop, so the card pulses
  onOpen: () => void;
};

/** The robot of the shown world, on the letters map. A tap opens the workshop, or wakes the robot up. */
export function RobotCard({ world, parts, awake, waiting, onOpen }: Props) {
  const scale = useSharedValue(1);
  const pulse = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  useEffect(() => {
    if (!waiting) return;
    scale.set(withRepeat(withTiming(ROBOT_PEAK, { duration: 700 }), -1, true));
    return () => {
      cancelAnimation(scale);
      scale.set(1);
    };
  }, [scale, waiting]);

  return (
    <Animated.View style={[styles.place, pulse]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Radionica"
        onPress={onOpen}
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      >
        <StillCanvas style={styles.robot} pointerEvents="none">
          <Group transform={IN_CARD}>
            <RobotFriend world={world} parts={parts} awake={awake} />
          </Group>
        </StillCanvas>
      </Pressable>
      <Text style={styles.count}>{partCount(parts.length, partsOf(world).length)}</Text>
    </Animated.View>
  );
}

/** "3 od 5 dijelova", but "3 od 4 dijela". */
export function partCount(on: number, all: number): string {
  return `${on} od ${all} ${all < 5 ? 'dijela' : 'dijelova'}`;
}

const SIZE = { width: ROBOT_CARD.width, height: ROBOT_CARD.height };
const IN_CARD = [{ translateX: 104 }, { translateY: 164 }, { scale: 0.62 }];

const styles = StyleSheet.create({
  place: { position: 'absolute', left: ROBOT_CARD.left, top: ROBOT_CARD.top },
  card: { ...SIZE, borderRadius: 32, backgroundColor: '#FFF1C4' },
  pressed: { transform: [{ scale: 0.96 }] },
  count: {
    marginTop: ROBOT_COUNT.gap,
    fontFamily: 'Baloo2_700Bold',
    fontSize: 26,
    lineHeight: ROBOT_COUNT.height,
    textAlign: 'center',
    color: '#12304A',
  },
  robot: SIZE,
});
