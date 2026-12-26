import { useCallback, useEffect, useState } from 'react';

import { currentProgress } from '../storage/currentProgress';
import type { Progress } from '../types';

/**
 * The rounds of a game: none until the progress is there, and new ones after `again`. `game` counts
 * the games, as the key of the screen. Keep `pick` stable: a new function starts a new game.
 */
export function useRounds<T>(pick: (progress: Progress) => T[]) {
  const [now, setNow] = useState<{ game: number; rounds: T[] }>({ game: 0, rounds: [] });
  const again = useCallback(() => {
    currentProgress().then((progress) =>
      setNow(({ game }) => ({ game: game + 1, rounds: pick(progress) })),
    );
  }, [pick]);
  useEffect(again, [again]);
  return { ...now, again };
}
