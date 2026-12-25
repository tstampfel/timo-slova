import { useCallback, useEffect, useReducer, useRef, useState } from 'react';

import { sayAll, stop } from '../voice';
import { afterSpeech } from '../voice/afterSpeech';
import { useAway } from '../voice/useAway';
import { nextRound, startRound } from './round';

/** How long a cog is the last lit one at least, also when its number cannot be heard. */
const COUNT_MS = 700;

/** Runs a round: carries out what it asks for and tells it when that is over. */
export function useRound(value: number) {
  const [round, dispatch] = useReducer(nextRound, value, startRound);
  const { phase, lit, say } = round;
  const counting = phase === 'count';
  const away = useAway();

  const spoken = useRef<Promise<void>>(Promise.resolve());
  const [heard, setHeard] = useState<string[]>(); // the last list that is over
  useEffect(() => {
    if (away || counting) return; // said again from the start when the child comes back
    spoken.current = sayAll(say);
    const cancel = afterSpeech(spoken.current, () => setHeard(say));
    return () => {
      cancel();
      stop();
      setHeard(undefined); // the same list may be said again
    };
  }, [say, away, counting]);

  useEffect(() => {
    if (away || !counting) return;
    let waiting = true;
    let pause: ReturnType<typeof setTimeout>;
    const seen = new Promise<void>((resolve) => (pause = setTimeout(resolve, COUNT_MS)));
    Promise.all([sayAll([`number-${lit}`]), seen]).then(() => {
      if (waiting) dispatch({ type: 'counted' });
    });
    return () => {
      waiting = false;
      clearTimeout(pause);
      stop();
    };
  }, [counting, lit, away]);

  // As in a lesson, Timo is done when he has drawn and also finished talking.
  const [drawn, setDrawn] = useState(false);
  const onShown = useCallback(() => setDrawn(true), []);
  useEffect(() => {
    if (!drawn || away) return;
    let waiting = true;
    spoken.current.then(() => {
      if (!waiting) return; // the voice was stopped, because the child left
      setDrawn(false);
      dispatch({ type: 'shown' });
    });
    return () => {
      waiting = false;
    };
  }, [drawn, away]);

  return {
    round,
    dispatch,
    onShown,
    allSaid: heard === say, // or there is no voice: see afterSpeech
    takesInk: phase === 'write' && !away,
  };
}
