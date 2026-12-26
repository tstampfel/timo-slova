import { useRouter } from 'expo-router';

import { WhichMissingScreen } from '../src/count/WhichMissingScreen';
import { whichMissingTask } from '../src/count/tasks';
import { pickRows } from '../src/engine/whichMissing';
import { useRounds } from '../src/games/useRounds';
import { finishGame } from '../src/storage/currentProgress';

/** The game "Koji nedostaje?": three rows, then again or back to the page "Igre". */
export default function WhichMissingRoute() {
  const router = useRouter();
  const { tasks, again } = useRounds(pick);
  if (tasks.length === 0) return null; // only for a moment

  const leave = () => router.dismissTo('/number-games');
  return (
    <WhichMissingScreen tasks={tasks} onDone={finishWhichMissing} onAgain={again} onLeave={leave} />
  );
}

const pick = () => pickRows().map(whichMissingTask);
const finishWhichMissing = () => finishGame('which-missing');
