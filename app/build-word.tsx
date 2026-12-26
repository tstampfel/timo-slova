import { useRouter } from 'expo-router';

import { letters } from '../content/letters';
import { words } from '../content/words';
import { BuildWordScreen } from '../src/build/BuildWordScreen';
import { buildRounds, buildWordOpen } from '../src/engine/buildWord';
import { useMap } from '../src/map/useMap';
import { finishGame } from '../src/storage/currentProgress';
import type { Progress } from '../src/types';

/** The game "Složi riječ": two words, then again or back to the page "Igre". */
export default function BuildWordRoute() {
  const router = useRouter();
  const game = useMap(toGame);
  if (!game?.open) return null;

  return (
    <BuildWordScreen
      newGame={game.newGame}
      onDone={finishBuildWord}
      onHome={() => router.dismissTo('/letter-games')}
    />
  );
}

const toGame = (progress: Progress) => ({
  open: buildWordOpen(progress, words, letters),
  newGame: (last: string[]) => buildRounds(progress, words, letters, last),
});

const finishBuildWord = () => finishGame('build-word');
