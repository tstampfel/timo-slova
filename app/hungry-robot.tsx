import { useRouter } from 'expo-router';

import { letters } from '../content/letters';
import { hungryOpen, hungryRounds } from '../src/engine/hungryRobot';
import { FOODS } from '../src/hungry/foods';
import { HungryRobotScreen } from '../src/hungry/HungryRobotScreen';
import { lettersMap } from '../src/map/lettersMap';
import { useMap } from '../src/map/useMap';
import { finishGame } from '../src/storage/currentProgress';
import type { Progress } from '../src/types';

/** The game "Gladni robot": four rounds, then again or back to the page "Igre". */
export default function HungryRobotRoute() {
  const router = useRouter();
  const game = useMap(toGame);
  if (!game?.open) return null;

  return (
    <HungryRobotScreen
      world={game.world}
      newGame={game.newGame}
      onDone={finishHungryRobot}
      onHome={() => router.dismissTo('/letter-games')}
    />
  );
}

const available = letters.map(({ id }) => id);

const toGame = (progress: Progress) => ({
  open: hungryOpen(progress, letters, FOODS),
  world: lettersMap(progress, available).world,
  newGame: () => hungryRounds(progress, letters, FOODS),
});

const finishHungryRobot = () => finishGame('hungry-robot');
