import { useEffect, useState } from 'react';

import { type ConfettiSize, confettiFor, type Finished } from '../engine/confetti';
import { currentProgress } from '../storage/currentProgress';

/**
 * The confetti for something the child is about to finish. Call it when the lesson starts, because
 * it needs the progress from before. Keep `finished` stable: a new object reads the progress again.
 */
export function useConfetti(finished: Finished): ConfettiSize | null {
  const [size, setSize] = useState<ConfettiSize | null>(null);
  useEffect(() => {
    let left = false;
    currentProgress().then((before) => {
      if (!left) setSize(confettiFor(finished, before));
    });
    return () => {
      left = true;
    };
  }, [finished]);
  return size;
}
