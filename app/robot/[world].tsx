import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { robots } from '../../content/robots';
import { nextInSession } from '../../src/lesson/nextInSession';
import { WORLDS } from '../../src/map/lettersMap';
import { isComplete } from '../../src/robot/parts';
import { currentProgress } from '../../src/storage/currentProgress';
import { Hills } from '../../src/ui/Hills';
import { WakeScreen } from '../../src/wake/WakeScreen';
import { WordScreen } from '../../src/word/WordScreen';

type Params = { world: string; from?: 'workshop'; rest?: string };

/**
 * /robot/Raketa. The complete robot of the world wakes up and the child writes its name. A robot
 * that is awake already only gets its name written again. A robot without all its parts leads to the
 * map.
 *
 * The house leads to the letters map, or with `from=workshop` back to the workshop. So does "Dalje",
 * but in a session `rest` are the glyphs that follow, and it goes on with them.
 */
export default function RobotRoute() {
  const { world: name, from, rest } = useLocalSearchParams<Params>();
  const router = useRouter();
  const robot = robots.find((one) => one.world === name);
  const [stage, setStage] = useState<'missing parts' | 'wake' | 'greeted' | 'again'>();
  useEffect(() => {
    const world = WORLDS.find((one) => one.name === name);
    if (!world) return;
    currentProgress().then((progress) => {
      if (!isComplete(world, progress)) setStage('missing parts');
      else setStage(progress.robotsAwake?.includes(name) ? 'again' : 'wake');
    });
  }, [name]);
  const onGreeted = useCallback(() => setStage('greeted'), []);

  if (!robot) return <Redirect href="/" />;
  if (stage === 'missing parts') return <Redirect href="/letters" />;
  if (!stage) return <Hills />;

  function leave() {
    if (from !== 'workshop') return router.dismissTo('/letters');
    router.dismissTo({ pathname: '/workshop/[world]', params: { world: name } });
  }
  const goOn = rest
    ? () => router.replace({ pathname: '/lesson/[glyph]', params: nextInSession(rest) })
    : leave;
  if (stage === 'wake') return <WakeScreen robot={robot} onGreeted={onGreeted} onLeave={leave} />;
  return (
    <WordScreen word={robot.name} greeted={stage === 'greeted'} onLeave={leave} onNext={goOn} />
  );
}
