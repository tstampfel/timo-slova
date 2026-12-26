import { useEffect, useReducer, useState } from 'react';

import {
  ABOUT_SAME,
  endsGroup,
  mayRemind,
  type MoreRound,
  nextMore,
  saysNumber,
  startMore,
} from '../engine/whoHasMore';
import { sayAll, stop } from '../voice';
import { afterSpeech } from '../voice/afterSpeech';
import { useAway } from '../voice/useAway';

/** How long a ball is the last lit one at least, also when its number cannot be heard. */
const COUNT_MS = 700;
/** Longer than any number word, for a voice that never reports its end. */
const WORD_LIMIT_MS = 2000;
const GROUP_PAUSE_MS = 600; // after the last ball of a group
const REMIND_MS = 8000; // without a tap, after Timo has finished talking

/** Runs a game: says its lines, counts, and asks once more when the child waits. */
export function useComparing(newGame: () => MoreRound[]) {
  const [game, dispatch] = useReducer(nextMore, newGame, (first) => startMore(first()));
  const { say, lit } = game;
  const away = useAway();
  const [explains, setExplains] = useState<string[]>(); // the `say` whose line about "Isto" has begun

  useEffect(() => {
    if (away) dispatch({ type: 'left' }); // what is said then waits until the child is back
  }, [away]);

  useEffect(() => {
    if (away || say.length === 0) return;
    const said = sayAll(say, (id) => id === ABOUT_SAME && setExplains(say));
    const cancel = afterSpeech(said, () => dispatch({ type: 'said' }));
    return () => {
      cancel();
      stop();
      setExplains(undefined);
    };
  }, [say, away]);

  const number = saysNumber(game);
  const pause = endsGroup(game) ? GROUP_PAUSE_MS : 0;
  useEffect(() => {
    if (away || number === undefined) return;
    let waiting = true;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const wait = (ms: number) =>
      new Promise<void>((resolve) => timers.push(setTimeout(resolve, ms)));
    const said = Promise.race([sayAll([`number-${number}`]), wait(WORD_LIMIT_MS)]);
    Promise.all([said, wait(COUNT_MS)])
      .then(() => wait(pause))
      .then(() => waiting && dispatch({ type: 'counted' }));
    return () => {
      waiting = false;
      timers.forEach(clearTimeout);
      stop();
    };
  }, [number, lit, pause, away]);

  const waits = !away && mayRemind(game);
  useEffect(() => {
    if (!waits) return;
    const quiet = setTimeout(() => dispatch({ type: 'remind' }), REMIND_MS);
    return () => clearTimeout(quiet);
  }, [waits]);

  return { game, dispatch, explains };
}
