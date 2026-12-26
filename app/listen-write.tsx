import { useRouter } from 'expo-router';

import { letters } from '../content/letters';
import { GameScreen } from '../src/count/GameScreen';
import { listenWriteTask } from '../src/count/tasks';
import { pickLettersToWrite } from '../src/engine/listenWrite';
import { useRounds } from '../src/games/useRounds';
import { finishGame } from '../src/storage/currentProgress';
import type { Progress } from '../src/types';
import { canSay } from '../src/voice/canSay';

/** The game "Slušaj i napiši": three letters, then again or back to the page "Igre". */
export default function ListenWriteRoute() {
  const router = useRouter();
  const { tasks, again } = useRounds(pick);
  if (tasks.length === 0) return null; // only until the progress is there

  const leave = () => router.dismissTo('/letter-games');
  return <GameScreen tasks={tasks} onDone={finishListenWrite} onAgain={again} onLeave={leave} />;
}

const pick = (progress: Progress) =>
  pickLettersToWrite(progress, letters, canSay).map(listenWriteTask);
const finishListenWrite = () => finishGame('listen-write');
