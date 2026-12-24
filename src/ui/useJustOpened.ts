import { useCallback, useEffect, useRef } from 'react';

const SETTLE_MS = 500;

/**
 * Tells whether the screen opened less than half a second ago. The second tap of a double tap on
 * the screen before it lands here, so whatever lies under that button must ignore it.
 * `open` is for a screen that stays mounted below others: false while one is above it.
 */
export function useJustOpened(open = true): () => boolean {
  const openedAt = useRef(0);
  useEffect(() => {
    if (open) openedAt.current = Date.now();
  }, [open]);
  return useCallback(() => Date.now() - openedAt.current < SETTLE_MS, []);
}
