import { useFrameCallback, useReducedMotion, useSharedValue } from 'react-native-reanimated';

/**
 * The time since the component opened, counted from `start`. It stands still at 0 when the tablet
 * asks for less motion.
 */
export function useClock(start = 0) {
  const still = useReducedMotion();
  const ms = useSharedValue(still ? 0 : start);
  // Added up, because every render starts the callback's own timeSinceFirstFrame again.
  useFrameCallback(({ timeSincePreviousFrame }) => {
    ms.set(ms.get() + (timeSincePreviousFrame ?? 0));
  }, !still);
  return { ms, still };
}
