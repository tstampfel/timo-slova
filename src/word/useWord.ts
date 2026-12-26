import { useEffect, useReducer } from 'react';

import { letters } from '../../content/letters';
import { robotNamed } from '../../content/robots';
import { usePlay } from '../lesson/useLesson';
import { finishWord } from '../storage/currentProgress';
import type { Point, Word } from '../types';
import { allWritten, isOver, nextWordState, startWord } from './wordState';

/**
 * Runs the writing of a word and saves it when all its letters are written. The progress of the
 * letters stays as it is, and the name of a robot is not saved. With `greeted` the first line has
 * been said on the screen before. Calls onWritten with the ink when the last letter has been seen
 * and its sound is over.
 */
export function useWord(word: Word, onWritten: (ink: Point[][][]) => void, greeted = false) {
  const [state, dispatch] = useReducer(nextWordState, word, (one) =>
    startWord(one, letters, greeted),
  );
  const { spoken, onShown, line, allSaid, takesInk } = usePlay(state.scene, dispatch);

  const saved = allWritten(state);
  useEffect(() => {
    if (saved && !robotNamed(word.id)) finishWord(word.id);
  }, [saved, word]);

  const over = isOver(state);
  const { written } = state;
  useEffect(() => {
    if (!over) return;
    let waiting = true;
    spoken.current.then(() => waiting && onWritten(written));
    return () => {
      waiting = false;
    };
  }, [over, written, spoken, onWritten]);

  /** The speaker: says the word again, but never over something else. */
  function onListen() {
    if (allSaid || !state.scene.say.length) dispatch({ type: 'listen' });
  }

  return { state, dispatch, onShown, onListen, line, takesInk };
}
