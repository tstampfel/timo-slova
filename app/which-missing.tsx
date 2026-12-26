import { useRouter } from 'expo-router';

import { WhichMissingScreen } from '../src/count/WhichMissingScreen';
import { pickRows } from '../src/engine/whichMissing';
import { useRounds } from '../src/games/useRounds';
import { finishGame } from '../src/storage/currentProgress';

/** The game "Koji nedostaje?": three rows, then again or back to the page "Igre". */
export default function WhichMissingRoute() {
  const router = useRouter();
  const { game, rounds, again } = useRounds(pick);
  if (rounds.length === 0) return null; // only for a moment

  const leave = () => router.dismissTo('/number-games');
  return (
    <WhichMissingScreen
      key={game}
      rows={rounds}
      onDone={finishWhichMissing}
      onAgain={again}
      onLeave={leave}
    />
  );
}

const pick = () => pickRows();
const finishWhichMissing = () => finishGame('which-missing');
