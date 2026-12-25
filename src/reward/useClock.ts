import { useFrameCallback, useReducedMotion, useSharedValue } from 'react-native-reanimated';

/** The time since the component opened. It stands still when the tablet asks for less motion. */
export function useClock() {
  const still = useReducedMotion();
  const ms = useSharedValue(0);
  // Added up, because every render starts the callback's own timeSinceFirstFrame again.
  useFrameCallback(({ timeSincePreviousFrame }) => {
    ms.set(ms.get() + (timeSincePreviousFrame ?? 0));
  }, !still);
  return { ms, still };
}
