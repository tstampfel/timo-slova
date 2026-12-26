import { useCallback, useEffect, useReducer, useRef, useState } from 'react';

import { finishGlyph } from '../storage/currentProgress';
import type { Glyph, Step } from '../types';
import { SETTLE_MS } from '../ui/useJustOpened';
import { sayAll, stop } from '../voice';
import { afterSpeech } from '../voice/afterSpeech';
import { useAway } from '../voice/useAway';
import { nextScene, type Scene, type SceneEvent, startScene, takesInk } from './scene';

/** How long a finished letter stays on the card before the next step. */
const FINISHED_MS = 1000;

export type LessonOptions = {
  start?: Step; // the first step, watch without it
  doneSound?: string; // said in place of the sound of the glyph when the lesson is done
  settles?: boolean; // no ink in the first half second, when a button was at the place of the card
  onWritten?: () => void; // the glyph is finished, before "Dalje"; keep it stable
};

/** Runs a lesson and saves the finished letter or digit. */
export function useLesson(
  glyph: Glyph,
  { start, doneSound = glyph.sound, settles = false, onWritten }: LessonOptions = {},
) {
  const [scene, dispatch] = useReducer(nextScene, null, () => startScene(glyph, start));
  const { busy, lesson } = scene;
  const played = usePlay(scene, dispatch, lesson.done ? doneSound : glyph.sound);

  const { missesPerStroke } = lesson;
  const written = lesson.done && busy !== 'together'; // Timo may still have to draw the last stroke
  useEffect(() => {
    if (written) finishGlyph(glyph.id, missesPerStroke, new Date());
  }, [written, glyph, missesPerStroke]);
  useEffect(() => {
    if (written) onWritten?.();
  }, [written, onWritten]);

  // As in useRound: a touch that begins while the card takes no ink never becomes a line.
  const [settled, setSettled] = useState(!settles);
  useEffect(() => {
    const moment = setTimeout(() => setSettled(true), SETTLE_MS);
    return () => clearTimeout(moment);
  }, []);

  return { scene, dispatch, ...played, takesInk: played.takesInk && settled };
}

/**
 * Carries out what a scene asks for and tells it when that is over. `sound` is what 'glyph-sound'
 * stands for; a word names its sounds itself.
 */
export function usePlay(scene: Scene, dispatch: (event: SceneEvent) => void, sound?: string) {
  const { busy, say } = scene;

  const [line, setLine] = useState(say[0]);
  const spoken = useRef<Promise<void>>(Promise.resolve());
  const [heard, setHeard] = useState<string[]>(); // the last list that is over
  const away = useAway();
  useEffect(() => {
    if (away) return; // said again from the start when the child comes back
    const ids = say.map((id) => (id === 'glyph-sound' && sound ? sound : id));
    spoken.current = sayAll(ids, setLine);
    const cancel = afterSpeech(spoken.current, () => setHeard(say));
    return () => {
      cancel();
      stop();
      setHeard(undefined); // the same list may be said again
    };
  }, [say, sound, away]);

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
  }, [drawn, away, dispatch]);

  useEffect(() => {
    if (busy !== 'finished') return;
    const pause = setTimeout(() => dispatch({ type: 'pauseOver' }), FINISHED_MS);
    return () => clearTimeout(pause);
  }, [busy, dispatch]);

  return {
    spoken,
    onShown,
    line,
    allSaid: heard === say, // or there is no voice: see afterSpeech
    // Not while away: a half-drawn line is dropped, and the child starts that stroke again.
    takesInk: takesInk(scene) && !away,
  };
}
