import { useEffect, useState } from 'react';

import { say, stop } from '../voice';
import { afterSpeech } from '../voice/afterSpeech';
import { useAway } from '../voice/useAway';

const PAUSE_MS = 500; // before the first letter, and before the whole word
const GAP_MS = 200; // between letters, so they already sound like the start of a word
const SILENT_MS = 600; // how long a card is lit when its sound is missing
const HEARD_MS = 300; // a line that is over sooner was not heard: the shortest sound is longer

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Resolves when the line has been said, or a moment later when there was nothing to hear. */
export async function sayOrWait(id: string) {
  const start = performance.now();
  await say(id);
  const took = performance.now() - start;
  if (took < HEARD_MS) await wait(SILENT_MS - took);
}

/**
 * Sounds out a finished word: each letter, then the whole word, then "Bravo!". `sounds` has one
 * line for each letter; keep it the same between renders. `onAgain` sounds out the letters and the
 * word once more, without "Bravo!"; it is missing while Timo speaks.
 */
export function useSounding(sounds: string[], wholeWord: string) {
  const [lit, setLit] = useState<number[]>([]); // the cards of what is being said
  const [alive, setAlive] = useState(false); // the whole word has been said
  const [over, setOver] = useState(false); // and "Bravo!" too
  const [again, setAgain] = useState(false); // sounded out once more, after a tap
  const sounding = !alive || again;
  const away = useAway();

  useEffect(() => {
    if (away || !sounding) return; // from the start again when the child comes back
    let going = true;
    async function run() {
      for (const [i, sound] of sounds.entries()) {
        await wait(i > 0 ? GAP_MS : again ? 0 : PAUSE_MS); // a tap is answered at once
        if (!going) return;
        setLit([i]);
        await sayOrWait(sound);
        if (!going) return;
        setLit([]);
      }
      await wait(PAUSE_MS);
      if (!going) return;
      setLit([...sounds.keys()]);
      await sayOrWait(wholeWord);
      if (!going) return;
      setLit([]);
      setAlive(true);
      setAgain(false);
    }
    run();
    return () => {
      going = false;
      stop();
      setLit([]);
    };
  }, [sounds, wholeWord, away, sounding, again]);

  useEffect(() => {
    if (away || !alive || over) return;
    const cancel = afterSpeech(say('bravo'), () => setOver(true));
    return () => {
      cancel();
      stop();
    };
  }, [away, alive, over]);

  const done = over && !again;
  return { lit, alive, over: done, onAgain: done ? () => setAgain(true) : undefined };
}
