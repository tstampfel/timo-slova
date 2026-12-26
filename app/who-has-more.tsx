import { useRouter } from 'expo-router';

import { pickMoreRounds, whoHasMoreOpen } from '../src/engine/whoHasMore';
import { useMap } from '../src/map/useMap';
import { WhoHasMoreScreen } from '../src/more/WhoHasMoreScreen';
import { finishGame } from '../src/storage/currentProgress';
import type { Progress } from '../src/types';

/** The game "Tko ima više?": five rounds, then again or back to the page "Igre". */
export default function WhoHasMoreRoute() {
  const router = useRouter();
  const game = useMap(toGame);
  if (!game?.open) return null;

  return (
    <WhoHasMoreScreen
      newGame={game.newGame}
      onDone={finishWhoHasMore}
      onHome={() => router.dismissTo('/number-games')}
    />
  );
}

const toGame = (progress: Progress) => ({
  open: whoHasMoreOpen(progress),
  newGame: () => pickMoreRounds(progress.numbers),
});

const finishWhoHasMore = () => finishGame('who-has-more');
