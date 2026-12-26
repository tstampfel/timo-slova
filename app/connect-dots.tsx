import { useRouter } from 'expo-router';

import { ConnectDotsScreen } from '../src/dots/ConnectDotsScreen';
import { PICTURE_IDS } from '../src/dots/pictures';
import { howManyDots, nextPicture } from '../src/engine/dots';
import { useMap } from '../src/map/useMap';
import type { Progress } from '../src/types';

/** The game "Spoji točke", opened from its card on the page "Igre". */
export default function ConnectDotsRoute() {
  const router = useRouter();
  const start = useMap(toStart);
  if (!start) return null; // only for a moment
  return <ConnectDotsScreen {...start} onLeave={() => router.dismissTo('/number-games')} />;
}

const toStart = (progress: Progress) => ({
  first: nextPicture(PICTURE_IDS, progress.lastDots),
  count: howManyDots(progress),
});
