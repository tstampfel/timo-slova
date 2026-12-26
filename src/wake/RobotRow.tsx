import { Group } from '@shopify/react-native-skia';
import { useIsFocused } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { type NamedRobot, robots } from '../../content/robots';
import { WORLDS } from '../map/lettersMap';
import { useMap } from '../map/useMap';
import { partsOf } from '../robot/parts';
import { RobotFriend } from '../robot/RobotFriend';
import type { Progress } from '../types';
import { StillCanvas } from '../ui/StillCanvas';
import { useJustOpened } from '../ui/useJustOpened';
import { say, stop } from '../voice';
import { useAway } from '../voice/useAway';

const LEFT_OF_TIMO = 4; // so many have room there, the others stand on his right
const SIZE = { width: 96, height: 112 };
const PLACE = [{ translateX: SIZE.width / 2 }, { translateY: 64 }, { scale: 0.29 }];

const awakeRobots = ({ robotsAwake = [] }: Progress) =>
  robots.filter(({ world }) => robotsAwake.includes(world));

/** The robots that are awake, on the start screen on both sides of Timo. */
export function RobotRow() {
  const awake = useMap(awakeRobots) ?? [];
  const focused = useIsFocused();
  const justOpened = useJustOpened(focused);
  const away = useAway();
  useEffect(() => {
    if (focused && !away) return stop; // no name goes on over the next screen or outside the app
  }, [focused, away]);
  const row = (some: NamedRobot[]) =>
    some.map((robot) => <SmallRobot key={robot.world} robot={robot} justOpened={justOpened} />);
  return (
    <>
      <View style={[styles.row, styles.left]} pointerEvents="box-none">
        {row(awake.slice(0, LEFT_OF_TIMO))}
      </View>
      <View style={[styles.row, styles.right]} pointerEvents="box-none">
        {row(awake.slice(LEFT_OF_TIMO))}
      </View>
    </>
  );
}

/** A tap: it hops and says its name. */
function SmallRobot({ robot, justOpened }: { robot: NamedRobot; justOpened: () => boolean }) {
  const { name } = robot;
  const world = WORLDS.find((one) => one.name === robot.world)!;
  const still = useReducedMotion();
  const y = useSharedValue(0);
  const hop = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));

  function greet() {
    if (justOpened()) return;
    say(name.sound);
    if (still) return;
    y.set(withSequence(withTiming(-24, { duration: 180 }), withTiming(0, { duration: 220 })));
  }

  return (
    <Pressable accessibilityRole="button" accessibilityLabel={name.id} onPress={greet}>
      <Animated.View style={hop}>
        <StillCanvas style={SIZE} pointerEvents="none">
          <Group transform={PLACE}>
            <RobotFriend world={world} parts={partsOf(world)} awake />
          </Group>
        </StillCanvas>
      </Animated.View>
    </Pressable>
  );
}

// Below the doors, which end at 610, and above the navigation bar.
const styles = StyleSheet.create({
  row: { position: 'absolute', top: 618, flexDirection: 'row' },
  left: { right: 1280 - 464 },
  right: { left: 816 },
});
