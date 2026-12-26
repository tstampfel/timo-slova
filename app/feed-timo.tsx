import { useRouter } from 'expo-router';

import { feedOpen, feedRounds, startFeeding } from '../src/engine/feedTimo';
import { FeedTimoScreen } from '../src/feeding/FeedTimoScreen';
import { useMap } from '../src/map/useMap';
import { finishFeedRound, finishGame } from '../src/storage/currentProgress';
import type { Progress } from '../src/types';

/** The game "Nahrani Timu": three rounds, then again or back to the page "Igre". */
export default function FeedTimoRoute() {
  const router = useRouter();
  const game = useMap(toGame);
  if (!game?.open) return null;

  return (
    <FeedTimoScreen
      newGame={game.newGame}
      onRight={finishFeedRound}
      onDone={finishFeedTimo}
      onHome={() => router.dismissTo('/number-games')}
    />
  );
}

const toGame = (progress: Progress) => ({
  open: feedOpen(progress),
  // The saved count is read for each game: the one before may have changed it.
  newGame: () => startFeeding(feedRounds(progress.numbers), progress.feedingRight ?? 0),
});

const finishFeedTimo = () => finishGame('feed-timo');
