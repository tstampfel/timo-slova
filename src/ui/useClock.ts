import { useEffect } from 'react';
import { useFrameCallback, useReducedMotion, useSharedValue } from 'react-native-reanimated';

/**
 * Milliseconds that `running` has been true, counted from `start`. Stands still at 0 when the tablet
 * asks for less motion.
 */
export function useClock(running = true, start = 0) {
  const still = useReducedMotion();
  const ms = useSharedValue(still ? 0 : start);
  // Added up, because every render starts the callback's own timeSinceFirstFrame again.
  const loop = useFrameCallback(({ timeSincePreviousFrame }) => {
    ms.set(ms.get() + (timeSincePreviousFrame ?? 0));
  }, false);
  // Not with the argument above: the hook reads that only in the first render.
  const active = running && !still;
  useEffect(() => loop.setActive(active), [loop, active]);
  return { ms, still };
}
