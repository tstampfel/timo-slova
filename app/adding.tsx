import { useRouter } from 'expo-router';

import { AddingScreen } from '../src/adding/AddingScreen';
import { pickSums } from '../src/engine/adding';
import { useRounds } from '../src/games/useRounds';
import { finishGame, finishSum } from '../src/storage/currentProgress';
import type { Progress } from '../src/types';

/** The game "Stroj za zbrajanje": four sums, then again or back to the page "Igre". */
export default function AddingRoute() {
  const router = useRouter();
  const { tasks: sums, again } = useRounds(pick);
  if (sums.length === 0) return null; // only until the progress is there

  return (
    <AddingScreen
      tasks={sums}
      onRight={finishSum}
      onDone={finishAdding}
      onAgain={again}
      onLeave={() => router.dismissTo('/number-games')}
    />
  );
}

const pick = ({ numbers, addingRight = 0 }: Progress) => pickSums(numbers, addingRight);
const finishAdding = () => finishGame('adding');
