import { useRouter } from 'expo-router';

import { pickTakings } from '../src/engine/taking';
import { useRounds } from '../src/games/useRounds';
import { finishGame, finishTaking } from '../src/storage/currentProgress';
import { TakingScreen } from '../src/taking/TakingScreen';
import type { Progress } from '../src/types';

/** The game "Miš i sir": four rounds, then again or back to the page "Igre". */
export default function TakingRoute() {
  const router = useRouter();
  const { tasks, again } = useRounds(pick);
  if (tasks.length === 0) return null; // only until the progress is there

  return (
    <TakingScreen
      tasks={tasks}
      onRight={finishTaking}
      onDone={finish}
      onAgain={again}
      onLeave={() => router.dismissTo('/number-games')}
    />
  );
}

const pick = ({ numbers, takingRight = 0 }: Progress) => pickTakings(numbers, takingRight);
const finish = () => finishGame('taking');
