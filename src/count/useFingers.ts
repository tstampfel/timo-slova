import { useMemo } from 'react';
import {
  GestureStateManager,
  type ManualGestureConfig,
  useManualGesture,
} from 'react-native-gesture-handler';

import type { Point } from '../types';

/**
 * Calls `down` for every finger that lands, also while others rest. Keep it stable, see the config.
 * Not a Pressable or onTouchStart: React Native sends every finger to the view under the first
 * one, so a second finger or hand would be lost.
 */
export function useFingers(down: (touch: Point) => void) {
  // Memoized, because a new config is sent to Android, and a finger landing just then may be lost.
  const config = useMemo<ManualGestureConfig>(
    () => ({
      runOnJS: true,
      onTouchesDown: ({ changedTouches }) => {
        for (const touch of changedTouches) down(touch);
      },
      onTouchesUp: ({ numberOfTouches, handlerTag }) => {
        if (numberOfTouches === 0) GestureStateManager.fail(handlerTag);
      },
    }),
    [down],
  );
  return useManualGesture(config);
}
