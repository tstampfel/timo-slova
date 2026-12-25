import { useCallback, useEffect, useRef } from 'react';

/** How long a screen that has just opened ignores touches. */
export const SETTLE_MS = 500;

/**
 * Tells whether the screen opened less than half a second ago. The second tap of a double tap on
 * the screen before it lands here, so whatever lies under that button must ignore it.
 * Not measured with Date: a changed clock on the tablet could block touches for hours.
 * `open` is for a screen that stays mounted below others: false while one is above it.
 */
export function useJustOpened(open = true): () => boolean {
  const openedAt = useRef(-Infinity);
  useEffect(() => {
    if (open) openedAt.current = performance.now();
  }, [open]);
  return useCallback(() => performance.now() - openedAt.current < SETTLE_MS, []);
}
