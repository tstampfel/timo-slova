import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { finishGlyph } from '../storage/currentProgress';
import type { Glyph } from '../types';
import { sayAll, stop } from '../voice';
import { afterSpeech } from '../voice/afterSpeech';
import { nextScene, startScene, takesInk } from './scene';

/** How long a finished letter stays on the card before the next step. */
const FINISHED_MS = 1000;

/** Runs a lesson: carries out what the scene asks for and tells it when that is over. */
export function useLesson(glyph: Glyph) {
  const [scene, dispatch] = useReducer(nextScene, glyph, startScene);
  const { busy, lesson, say } = scene;

  const [line, setLine] = useState(say[0]);
  const spoken = useRef<Promise<void>>(Promise.resolve());
  const [heard, setHeard] = useState<string[]>(); // the last list that is over
  const away = useAway();
  useEffect(() => {
    if (away) return; // said again from the start when the child comes back
    const ids = say.map((id) => (id === 'glyph-sound' ? glyph.sound : id));
    spoken.current = sayAll(ids, setLine);
    const cancel = afterSpeech(spoken.current, () => setHeard(say));
    return () => {
      cancel();
      stop();
      setHeard(undefined); // the same list may be said again
    };
  }, [say, glyph, away]);

  // Timo is done when he has drawn and also finished talking, so the next line never cuts him off.
  // The voice has a time limit, so this always comes.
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

  useEffect(() => {
    if (busy !== 'finished') return;
    const pause = setTimeout(() => dispatch({ type: 'pauseOver' }), FINISHED_MS);
    return () => clearTimeout(pause);
  }, [busy]);

  const { missesPerStroke } = lesson;
  const written = lesson.done && busy !== 'together'; // Timo may still have to draw the last stroke
  useEffect(() => {
    if (written) finishGlyph(glyph.id, missesPerStroke, new Date());
  }, [written, glyph, missesPerStroke]);

  return {
    scene,
    dispatch,
    onShown,
    line,
    allSaid: heard === say, // or there is no voice: see afterSpeech
    // Not while away: a half-drawn line is dropped, and the child starts that stroke again.
    takesInk: takesInk(scene) && !away,
  };
}

/** True while the app is in the background or the screen is off. */
function useAway(): boolean {
  const [away, setAway] = useState(false);
  useEffect(() => {
    const change = AppState.addEventListener('change', (state) => setAway(state === 'background'));
    return () => change.remove();
  }, []);
  return away;
}
