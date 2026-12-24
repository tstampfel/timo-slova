import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { currentProgress } from '../storage/currentProgress';
import type { Progress } from '../types';

/**
 * What a map shows, made again on every visit, so something finished a moment ago is marked.
 * Keep `toMap` stable: a new function reads the progress again.
 */
export function useMap<T extends object>(toMap: (progress: Progress) => T): T | undefined {
  const [map, setMap] = useState<T>();

  useFocusEffect(
    useCallback(() => {
      let left = false;
      currentProgress().then((progress) => {
        if (!left) setMap(toMap(progress));
      });
      return () => {
        left = true;
      };
    }, [toMap]),
  );

  return map;
}
