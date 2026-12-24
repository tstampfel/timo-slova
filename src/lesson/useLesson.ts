import { useCallback, useEffect, useReducer, useRef, useState } from 'react';

import { finishGlyph } from '../storage/currentProgress';
import type { Glyph } from '../types';
import { sayAll, stop } from '../voice';
import { nextScene, startScene } from './scene';

/** How long a finished letter stays on the card before the next step. */
const FINISHED_MS = 1000;

/** Runs a lesson: carries out what the scene asks for and tells it when that is over. */
export function useLesson(glyph: Glyph) {
  const [scene, dispatch] = useReducer(nextScene, glyph, startScene);
  const { busy, lesson, say } = scene;

  const [line, setLine] = useState(say[0]);
  const spoken = useRef<Promise<void>>(Promise.resolve());
  useEffect(() => {
    const ids = say.map((id) => (id === 'glyph-sound' ? glyph.sound : id));
    spoken.current = sayAll(ids, setLine);
  }, [say, glyph]);
  useEffect(() => stop, []);

  // Timo is done when he has drawn and also finished talking, so the next line never cuts him off.
  // The voice has a time limit, so this always comes.
  const onShown = useCallback(() => {
    spoken.current.then(() => dispatch({ type: 'shown' }));
  }, []);

  useEffect(() => {
    if (busy !== 'finished') return;
    const pause = setTimeout(() => dispatch({ type: 'pauseOver' }), FINISHED_MS);
    return () => clearTimeout(pause);
  }, [busy]);

  const { done, missesPerStroke } = lesson;
  useEffect(() => {
    if (done) finishGlyph(glyph.id, missesPerStroke, new Date());
  }, [done, glyph, missesPerStroke]);

  return { scene, dispatch, onShown, line };
}
