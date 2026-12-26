import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { robots } from '../../content/robots';
import { currentProgress } from '../../src/storage/currentProgress';
import { Hills } from '../../src/ui/Hills';
import { WakeScreen } from '../../src/wake/WakeScreen';
import { WordScreen } from '../../src/word/WordScreen';

/**
 * /robot/Raketa. The finished robot of the world wakes up and the child writes its name. A robot
 * that is awake already only gets its name written again.
 */
export default function RobotRoute() {
  const { world } = useLocalSearchParams<{ world: string }>();
  const router = useRouter();
  const [stage, setStage] = useState<'wake' | 'greeted' | 'again'>();
  useEffect(() => {
    currentProgress().then(({ robotsAwake = [] }) =>
      setStage(robotsAwake.includes(world) ? 'again' : 'wake'),
    );
  }, [world]);
  const onGreeted = useCallback(() => setStage('greeted'), []);

  const robot = robots.find((one) => one.world === world);
  if (!robot) return <Redirect href="/" />;
  const leave = () => router.dismissTo('/letters');
  if (!stage) return <Hills />;
  if (stage === 'wake') return <WakeScreen robot={robot} onGreeted={onGreeted} onLeave={leave} />;
  return <WordScreen word={robot.name} greeted={stage === 'greeted'} onLeave={leave} />;
}
