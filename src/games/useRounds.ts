import { useCallback, useEffect, useRef, useState } from 'react';

import type { Task } from '../count/tasks';
import { currentProgress } from '../storage/currentProgress';
import type { Progress } from '../types';

/**
 * The rounds of a game: none until the progress is there, and a new list after `again`. Keep `pick`
 * stable: a new function starts a new game.
 */
export function useRounds(pick: (progress: Progress) => Task[]) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const picking = useRef(false); // a double tap starts one new game
  useEffect(() => {
    picking.current = false;
  }, [tasks]);
  const again = useCallback(() => {
    if (picking.current) return;
    picking.current = true;
    currentProgress().then((progress) => setTasks(pick(progress)));
  }, [pick]);
  useEffect(again, [again]);
  return { tasks, again };
}
