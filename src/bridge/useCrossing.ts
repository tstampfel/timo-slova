import { useEffect, useState } from 'react';

import { say, stop } from '../voice';
import { afterSpeech } from '../voice/afterSpeech';
import { useAway } from '../voice/useAway';
import { sayOrWait } from '../word/useSounding';

/** How long Timo walks from one plank to the next. */
export const STEP_MS = 600;

/**
 * Timo's way over the bridge, while `crossing`. He steps on one plank after the other, and each one
 * sounds when he is there. On the other side he says "Bravo!". Keep `sounds`, one line for each
 * plank, the same between renders: a new list is a new bridge. After the background the current step
 * starts again.
 */
export function useCrossing(sounds: string[], crossing: boolean) {
  const [way, setWay] = useState({ sounds, step: 1, there: false });
  const now = way.sounds === sounds ? way : { sounds, step: 1, there: false };
  const { step, there } = now;
  const away = useAway();
  const otherSide = sounds.length + 1;
  const over = step > otherSide;

  useEffect(() => {
    if (!crossing || away || over) return;
    let here = true;
    let cancel = () => {};
    const goOn = () => here && setWay({ sounds, step: step + 1, there: false });
    const arrive = () => {
      setWay({ sounds, step, there: true });
      if (step < otherSide) sayOrWait(sounds[step - 1]).then(goOn);
      else cancel = afterSpeech(say('bravo'), goOn);
    };
    const walk = setTimeout(arrive, STEP_MS);
    return () => {
      here = false;
      clearTimeout(walk);
      cancel();
      stop();
    };
  }, [sounds, crossing, step, otherSide, over, away]);

  return {
    step: crossing ? Math.min(step, otherSide) : 0, // 0 in front of the bridge, planks from 1
    lit: crossing && there && step < otherSide ? step : 0, // the plank that sounds
    met: crossing && (over || (there && step === otherSide)),
    over: crossing && over, // and "Bravo!" is said
  };
}
