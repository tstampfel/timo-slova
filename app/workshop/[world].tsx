import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';

import { WORLDS } from '../../src/map/lettersMap';
import { WorkshopScreen } from '../../src/robot/WorkshopScreen';

/** /workshop/Raketa, opened from the letters map. After a new letter it is a part of the lesson. */
export default function WorkshopRoute() {
  const { world: name } = useLocalSearchParams<{ world: string }>();
  const router = useRouter();
  const world = WORLDS.find((one) => one.name === name);
  if (!world) return <Redirect href="/" />;
  const toMap = () => router.dismissTo('/letters');
  return <WorkshopScreen world={world} onDone={toMap} onLeave={toMap} />;
}
