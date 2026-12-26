import { useRouter } from 'expo-router';

import { HowManyScreen } from '../src/count/HowManyScreen';
import { pickRounds } from '../src/engine/howMany';
import { useRounds } from '../src/games/useRounds';
import { finishGame } from '../src/storage/currentProgress';
import type { Progress } from '../src/types';

/** The game "Koliko ih je?": a few rounds, then again or back to the page "Igre". */
export default function HowManyRoute() {
  const router = useRouter();
  const { game, rounds, again } = useRounds(pick);
  if (rounds.length === 0) return null; // only until the progress is there

  const leave = () => router.dismissTo('/number-games');
  return (
    <HowManyScreen
      key={game}
      rounds={rounds}
      onDone={finishHowMany}
      onAgain={again}
      onLeave={leave}
    />
  );
}

const pick = ({ numbers }: Progress) => pickRounds(numbers);
const finishHowMany = () => finishGame('how-many');
