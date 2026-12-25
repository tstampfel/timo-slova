import { useMemo } from 'react';
import {
  GestureStateManager,
  type ManualGestureConfig,
  type TouchData,
  useManualGesture,
} from 'react-native-gesture-handler';

type Fingers = {
  down: (touch: TouchData) => void;
  move?: (touch: TouchData) => void;
  up?: (touch: TouchData) => void;
  cancel?: (touch: TouchData) => void; // the tablet took the finger away, for example under a palm
};

/**
 * Tells about every finger on its own. Keep the functions stable, see the config.
 * Not a Pressable or onTouchStart: React Native sends every finger to the view under the first
 * one, so a second finger or hand would be lost.
 */
export function useFingers({ down, move, up, cancel }: Fingers) {
  // Memoized, because a new config is sent to Android, and a finger landing just then may be lost.
  const config = useMemo<ManualGestureConfig>(
    () => ({
      runOnJS: true,
      onTouchesDown: ({ changedTouches }) => changedTouches.forEach((touch) => down(touch)),
      onTouchesMove:
        move && (({ changedTouches }) => changedTouches.forEach((touch) => move(touch))),
      onTouchesUp: ({ changedTouches, numberOfTouches, handlerTag }) => {
        if (up) changedTouches.forEach((touch) => up(touch));
        if (numberOfTouches === 0) GestureStateManager.fail(handlerTag);
      },
      onTouchesCancel:
        cancel && (({ changedTouches }) => changedTouches.forEach((touch) => cancel(touch))),
    }),
    [down, move, up, cancel],
  );
  return useManualGesture(config);
}
