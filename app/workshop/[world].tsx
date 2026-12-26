import { Redirect, useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';

import { useLeaveFor } from '../../src/map/useLeaveFor';
import { useMap } from '../../src/map/useMap';
import { WORLDS } from '../../src/map/lettersMap';
import { isComplete } from '../../src/robot/parts';
import { WorkshopScreen } from '../../src/robot/WorkshopScreen';
import type { Progress } from '../../src/types';
import { useJustOpened } from '../../src/ui/useJustOpened';
import { useAfterWorkshop } from '../../src/wake/useAfterWorkshop';

const same = (progress: Progress) => ({ progress });

/** /workshop/Raketa, opened from the letters map. After a new letter it is a part of the lesson. */
export default function WorkshopRoute() {
  const { world: name } = useLocalSearchParams<{ world: string }>();
  const router = useRouter();
  const afterWorkshop = useAfterWorkshop();
  const { leaveFor } = useLeaveFor();
  const justOpened = useJustOpened(useIsFocused()); // also when the child comes back from the robot
  const progress = useMap(same)?.progress;
  const world = WORLDS.find((one) => one.name === name);
  if (!world) return <Redirect href="/" />;

  const toMap = () => router.dismissTo('/letters');
  const toRobot = () => {
    if (justOpened()) return;
    leaveFor({ pathname: '/robot/[world]', params: { world: name, from: 'workshop' } });
  };
  return (
    <WorkshopScreen
      world={world}
      awake={progress?.robotsAwake?.includes(name)}
      onRobot={progress && isComplete(world, progress) ? toRobot : undefined}
      onDone={() => afterWorkshop(world, toMap)}
      onLeave={() => !justOpened() && toMap()}
    />
  );
}
