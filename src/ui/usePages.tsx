import { useIsFocused } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Arrow } from './Arrow';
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
      {page > 0 && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Prethodna stranica"
          onPress={() => turnTo(page - 1)}
          style={({ pressed }) => [styles.arrow, styles.back, pressed && styles.pressed]}
        >
          <View style={styles.toLeft}>
            <Arrow color="#12304A" />
          </View>
        </Pressable>
      )}
      {start + onPage < all.length && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sljedeća stranica"
          onPress={() => turnTo(page + 1)}
          style={({ pressed }) => [styles.arrow, styles.next, pressed && styles.pressed]}
        >
          <Arrow color="#12304A" />
        </Pressable>
      )}
    </>
  );
  return { shown: all.slice(start, start + onPage), arrows, takesTap };
}

const styles = StyleSheet.create({
  arrow: {
    position: 'absolute',
    top: 24,
    width: 80,
    height: 80,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  back: { left: 1056 },
  next: { left: 1152 },
  pressed: { transform: [{ scale: 0.96 }] },
  toLeft: { transform: [{ rotate: '180deg' }] },
});
