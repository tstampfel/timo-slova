import { useLocalSearchParams, useRouter } from 'expo-router';

import { letters } from '../../content/letters';
import { digits } from '../../content/numbers';
import { BridgeScreen } from '../../src/bridge/BridgeScreen';
import { bridgeTask } from '../../src/bridge/bridgeTask';
import { pickPlanks } from '../../src/engine/bridge';
import { useRounds } from '../../src/games/useRounds';
import { lettersMap, WORLDS } from '../../src/map/lettersMap';
import { useMap } from '../../src/map/useMap';
import { finishGame } from '../../src/storage/currentProgress';
import type { Progress } from '../../src/types';

/** The game "Most za Timu", with letters or with numbers. Then again or back to the page "Igre". */
export default function BridgeRoute() {
  const router = useRouter();
  const { section } = useLocalSearchParams<{ section: string }>();
  const { pick, toWorld, finish, page } = section === 'numbers' ? NUMBERS : LETTERS;
  const { tasks, again } = useRounds(pick);
  const world = useMap(toWorld);
  if (tasks.length === 0 || !world) return null; // only until the progress is there

  const leave = () => router.dismissTo(page);
  return (
    <BridgeScreen tasks={tasks} world={world} onDone={finish} onAgain={again} onLeave={leave} />
  );
}

const available = letters.map(({ id }) => id);

const LETTERS = {
  pick: (progress: Progress) =>
    pickPlanks('letters', progress).map((id) => bridgeTask(letters.find((l) => l.id === id)!)),
  toWorld: (progress: Progress) => lettersMap(progress, available).world,
  finish: () => finishGame('bridge-letters'),
  page: '/letter-games',
} as const;

const NUMBERS = {
  pick: (progress: Progress) =>
    pickPlanks('numbers', progress).map((id) => bridgeTask(digits.find((d) => d.id === id)!)),
  toWorld: () => WORLDS[0],
  finish: () => finishGame('bridge-numbers'),
  page: '/number-games',
} as const;
