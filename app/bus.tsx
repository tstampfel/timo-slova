import { useRouter } from 'expo-router';

import { BusScreen } from '../src/bus/BusScreen';
import { pickRide } from '../src/engine/bus';
import { useRounds } from '../src/games/useRounds';
import { finishGame } from '../src/storage/currentProgress';
import type { Progress } from '../src/types';

/** The game "Autobus": one ride with four stops, then again or back to the page "Igre". */
export default function BusRoute() {
  const router = useRouter();
  const { tasks, again } = useRounds(pick);
  if (tasks.length === 0) return null; // only until the progress is there

  return (
    <BusScreen
      tasks={tasks}
      onDone={finish}
      onAgain={again}
      onLeave={() => router.dismissTo('/number-games')}
    />
  );
}

const pick = ({ numbers }: Progress) => pickRide(numbers);
const finish = () => finishGame('bus');
