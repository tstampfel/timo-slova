import { useFrameCallback, useReducedMotion, useSharedValue } from 'react-native-reanimated';

/** Milliseconds since `running` became true. Stands still when the tablet asks for less motion. */
export function useClock(running: boolean) {
  const still = useReducedMotion();
  const ms = useSharedValue(0);
  // Added up, because every render starts the callback's own timeSinceFirstFrame again.
  useFrameCallback(({ timeSincePreviousFrame }) => {
    ms.set(ms.get() + (timeSincePreviousFrame ?? 0));
  }, running && !still);
  return { ms, still };
}
