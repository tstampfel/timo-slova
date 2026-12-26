import { useIsFocused } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet } from 'react-native';

import { PageArrow } from './PageArrow';
import { SETTLE_MS, useJustOpened } from './useJustOpened';

/**
 * Cards on pages, with an arrow only if there is a page that way. For a screen that stays mounted
 * below the one it opens. Every tap on a card has to ask `takesTap`.
 */
export function usePages<T>(all: T[], onPage: number) {
  const [page, setPage] = useState(0);
  // A button of the screen before this one may be where a card or an arrow is.
  const justOpened = useJustOpened(useIsFocused());
  const justTapped = useRef(false);

  /** One tap at a time: the second tap of a double tap must not turn another page or open a card. */
  function takesTap(): boolean {
    if (justOpened() || justTapped.current) return false;
    justTapped.current = true;
    setTimeout(() => (justTapped.current = false), SETTLE_MS);
    return true;
  }

  function turnTo(next: number) {
    if (takesTap()) setPage(next);
  }

  const start = page * onPage;
  const arrows = (
    <>
      {page > 0 && <PageArrow to="back" onPress={() => turnTo(page - 1)} style={styles.back} />}
      {start + onPage < all.length && (
        <PageArrow to="next" onPress={() => turnTo(page + 1)} style={styles.next} />
      )}
    </>
  );
  return { shown: all.slice(start, start + onPage), arrows, takesTap };
}

const styles = StyleSheet.create({
  back: { left: 1056, top: 24 },
  next: { left: 1152, top: 24 },
});
