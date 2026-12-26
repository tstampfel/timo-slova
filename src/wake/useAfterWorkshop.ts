import { useRouter } from 'expo-router';

import type { World } from '../map/lettersMap';
import { isComplete } from '../robot/parts';
import { currentProgress } from '../storage/currentProgress';

/**
 * For "Dalje" in the workshop. A robot that has just got its last part wakes up first; else
 * `goOn`. `rest` are the glyphs that follow in the session: they go along to the robot.
 */
export function useAfterWorkshop() {
  const router = useRouter();
  return async (world: World, goOn: () => void, rest = '') => {
    const progress = await currentProgress();
    if (!isComplete(world, progress) || progress.robotsAwake?.includes(world.name)) return goOn();
    // In place of the workshop, so Android back leads to the map and not to a finished workshop.
    router.replace({ pathname: '/robot/[world]', params: { world: world.name, rest } });
  };
}
