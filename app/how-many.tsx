import { useRouter } from 'expo-router';

import { HowManyScreen } from '../src/count/HowManyScreen';
import { howManyTask } from '../src/count/tasks';
import { pickRounds } from '../src/engine/howMany';
import { useRounds } from '../src/games/useRounds';
import { finishGame } from '../src/storage/currentProgress';
import type { Progress } from '../src/types';

/** The game "Koliko ih je?": a few rounds, then again or back to the page "Igre". */
export default function HowManyRoute() {
  const router = useRouter();
  const { tasks, again } = useRounds(pick);
  if (tasks.length === 0) return null; // only until the progress is there

  const leave = () => router.dismissTo('/number-games');
  return <HowManyScreen tasks={tasks} onDone={finishHowMany} onAgain={again} onLeave={leave} />;
}

const pick = ({ numbers }: Progress) => pickRounds(numbers).map(howManyTask);
const finishHowMany = () => finishGame('how-many');
