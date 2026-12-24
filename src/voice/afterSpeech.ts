import { isSpeaking } from './index';

const CHECK_MS = 250;
const SILENCE_MS = 3000;

/**
 * Calls onOver once, when Timo has said everything: for a button that must not come before that.
 * `said` is the promise of say() or sayAll(). It alone is not enough. Without a voice it is over at
 * once, and a voice that never reports its end holds it up. So if nothing was heard, or nothing is
 * heard any more, onOver comes after 3 seconds of silence: the child never gets stuck.
 * Returns a function that cancels it. Call that before stop(), which ends `said` too.
 */
export function afterSpeech(said: Promise<void>, onOver: () => void): () => void {
  let heard = false;
  let allSaid = false;
  let silence = 0;
  let waiting = true;

  const cancel = () => {
    waiting = false;
    clearInterval(checks);
  };
  const finish = () => {
    if (!waiting) return;
    cancel();
    onOver();
  };
  const checks = setInterval(() => {
    silence += CHECK_MS;
    if (silence >= SILENCE_MS) return finish();
    isSpeaking().then(
      (speaking) => {
        if (!speaking) return;
        heard = true;
        silence = 0;
        if (allSaid) finish();
      },
      () => {}, // counts as silence
    );
  }, CHECK_MS);

  said.then(() => {
    allSaid = true;
    if (heard) finish();
  });
  return cancel;
}
