import { useCallback, useEffect, useState } from 'react';

import {
  type FeedGame,
  finishFeeding,
  giveCog,
  goOnFeeding,
  isLastFed,
  leaveFeeding,
  remindToFeed,
} from '../engine/feedTimo';
import { sayAll, stop } from '../voice';
import { afterSpeech } from '../voice/afterSpeech';
import { useAway } from '../voice/useAway';
import { FLY_MS } from './Cogs';

const REMIND_MS = 8000; // without a tap, after Timo has finished talking
/** Each number of the second counting takes so long at least: slow enough to count along. */
const COUNT_MS = 1000;
/** Longer than any number word. After it he counts on, if a voice never reports its end. */
const WORD_LIMIT_MS = 2000;

/** Runs a game: says its lines, and goes on when they are over. */
export function useFeedingTimo(newGame: () => FeedGame) {
  const [game, setGame] = useState(newGame);
  const { say, stage, rounds, reminded } = game;
  const last = isLastFed(game);
  const [heard, setHeard] = useState<string[]>(); // the last lines that are over
  const [finished, setFinished] = useState<FeedGame['rounds']>(); // the game that is over
  const ready = finished === rounds; // for another game; there is nothing more to say

  // In the background, so that the child comes back to a question or to the end of the game.
  const away = useAway();
  const [wasAway, setWasAway] = useState(away);
  if (away !== wasAway) {
    setWasAway(away);
    if (away && last) setFinished(rounds);
    else if (away) setGame(leaveFeeding);
  }

  useEffect(() => {
    if (away || ready) return;
    let waiting = true;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const pause = (ms: number) =>
      new Promise<void>((resolve) => timers.push(setTimeout(resolve, ms)));
    const goOn = () => {
      if (!waiting) return;
      if (last) setFinished(rounds);
      else setGame(goOnFeeding);
    };
    let cancel = () => {};
    if (stage === 'back') pause(FLY_MS).then(goOn);
    else {
      const said = sayAll(say);
      if (stage === 'give') said.then(() => waiting && setHeard(say));
      else if (stage === 'count') {
        Promise.all([Promise.race([said, pause(WORD_LIMIT_MS)]), pause(COUNT_MS)]).then(goOn);
      } else cancel = afterSpeech(said, goOn);
    }
    return () => {
      waiting = false;
      timers.forEach(clearTimeout);
      cancel();
      stop();
      setHeard(undefined); // the same lines may be said again
    };
  }, [say, stage, rounds, last, ready, away]);

  const waits = heard === say && stage === 'give' && !reminded && !away;
  useEffect(() => {
    if (!waits) return;
    const remind = () => setGame((now) => (now.say === say ? remindToFeed(now) : now));
    const quiet = setTimeout(remind, REMIND_MS);
    return () => clearTimeout(quiet);
  }, [waits, say]);

  return {
    game,
    ready,
    // Two fingers may land at once, and each gives its cog.
    tap: useCallback((cog: number) => setGame((now) => giveCog(now, cog)), []),
    finish: useCallback(() => setGame(finishFeeding), []),
    // Of two fast taps only the first one starts a game.
    again: () => ready && setGame((now) => (now === game ? newGame() : now)),
  };
}
