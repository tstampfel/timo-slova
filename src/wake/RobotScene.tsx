import { Group } from '@shopify/react-native-skia';
import { type SharedValue, useDerivedValue } from 'react-native-reanimated';

import { WORLDS } from '../map/lettersMap';
import { partsOf } from '../robot/parts';
import { RobotFriend } from '../robot/RobotFriend';
import { SCENE } from '../word/scenes';
import { poseAt, type Stage } from './motion';

const FEET = { x: 0, y: 158 }; // in the drawing of the robot, where it leans around

type Props = { world: string; stage: Stage; ms: SharedValue<number> };

/** The finished robot of a world, around 0, 0. `ms` is the time since the stage began. */
export function MovingRobot({ world, stage, ms }: Props) {
  const robot = WORLDS.find(({ name }) => name === world)!;
  const arm = useDerivedValue(() => poseAt(stage, ms.get()).arm);
  const move = useDerivedValue(() => {
    const { y, lean } = poseAt(stage, ms.get());
    return [{ translateY: y }, { rotate: lean }];
  });
  return (
    <Group transform={move} origin={FEET}>
      <RobotFriend world={robot} parts={partsOf(robot)} awake={stage !== 'asleep'} arm={arm} />
    </Group>
  );
}

const IN_SCENE = [{ translateX: SCENE.width / 2 }, { translateY: 145 }, { scale: 0.54 }];

type SceneProps = { world: string; dancing: boolean; ms: SharedValue<number> };

/** The scene above the bubble while its name is written: it dances when the name is finished. */
export function RobotScene({ world, dancing, ms }: SceneProps) {
  return (
    <Group transform={IN_SCENE}>
      <MovingRobot world={world} stage={dancing ? 'dancing' : 'greeting'} ms={ms} />
    </Group>
  );
}
