import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { currentProgress } from '../storage/currentProgress';
import type { Progress } from '../types';

/**
 * What a map shows, made again on every visit, so something finished a moment ago is marked.
 * `toMap` also gets what was shown on the visit before. The map stays open below a lesson, so it
 * can tell what is new. After the app was closed there is no visit before.
 * Keep `toMap` stable: a new function reads the progress again.
 */
export function useMap<T extends object>(
  toMap: (progress: Progress, last?: T) => T,
): T | undefined {
  const [map, setMap] = useState<T>();

  useFocusEffect(
    useCallback(() => {
      let left = false;
      currentProgress().then((progress) => {
        if (!left) setMap((last) => toMap(progress, last));
      });
      return () => {
        left = true;
      };
    }, [toMap]),
  );

  return map;
}
