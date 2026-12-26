import { useRouter } from 'expo-router';

import { letters } from '../content/letters';
import { ListenWriteScreen } from '../src/count/ListenWriteScreen';
import { pickLettersToWrite } from '../src/engine/listenWrite';
import { useRounds } from '../src/games/useRounds';
import { finishGame } from '../src/storage/currentProgress';
import type { Progress } from '../src/types';
import { canSay } from '../src/voice/canSay';

/** The game "Slušaj i napiši": three letters, then again or back to the page "Igre". */
export default function ListenWriteRoute() {
  const router = useRouter();
  const { game, rounds, again } = useRounds(pick);
  if (rounds.length === 0) return null; // only until the progress is there

  const leave = () => router.dismissTo('/letter-games');
  return (
    <ListenWriteScreen
      key={game}
      rounds={rounds}
      onDone={finishListenWrite}
      onAgain={again}
      onLeave={leave}
    />
  );
}

const pick = (progress: Progress) => pickLettersToWrite(progress, letters, canSay);
const finishListenWrite = () => finishGame('listen-write');
