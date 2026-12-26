import { useRouter } from 'expo-router';

import { pickTrains } from '../src/engine/numberTrain';
import { useRounds } from '../src/games/useRounds';
import { finishGame } from '../src/storage/currentProgress';
import { TrainScreen } from '../src/train/TrainScreen';
import type { Progress } from '../src/types';

/** The game "Vlak do 20": four trains, then again or back to the page "Igre". */
export default function NumberTrainRoute() {
  const router = useRouter();
  const { tasks, again } = useRounds(pick);
  if (tasks.length === 0) return null; // only until the progress is there

  const leave = () => router.dismissTo('/number-games');
  return <TrainScreen tasks={tasks} onDone={finishTrain} onAgain={again} onLeave={leave} />;
}

const pick = ({ numbers }: Progress) => pickTrains(numbers);
const finishTrain = () => finishGame('number-train');
