import { useIsFocused, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { words } from '../content/words';
import { madeWords } from '../src/engine/session';
import { useMap } from '../src/map/useMap';
import type { Progress, Word } from '../src/types';
import { Arrow } from '../src/ui/Arrow';
import { Hills } from '../src/ui/Hills';
import { HomeButton } from '../src/ui/HomeButton';
import { SETTLE_MS, useJustOpened } from '../src/ui/useJustOpened';
import { WordScene } from '../src/word/WordScene';

// Sizes on the 1280 x 800 screen. Everything ends above 732, as on the letters map.

const ON_PAGE = 8;
const toAlbum = (progress: Progress) => madeWords(progress, words);

/** The album: the child picks a finished word and writes it again. It stays open below the word. */
export default function WordsScreen() {
  const router = useRouter();
  const made = useMap(toAlbum) ?? [];
  const [page, setPage] = useState(0);
  // The button of the map and the "Dalje" of a word are where the right arrow is.
  const justOpened = useJustOpened(useIsFocused());
  const justTapped = useRef(false);

  /** One tap at a time: the second tap of a double tap must not turn another page or open a word. */
  function takesTap(): boolean {
    if (justOpened() || justTapped.current) return false;
    justTapped.current = true;
    setTimeout(() => (justTapped.current = false), SETTLE_MS);
    return true;
  }

  function turnTo(next: number) {
    if (takesTap()) setPage(next);
  }

  function openWord(id: string) {
    if (takesTap()) router.navigate({ pathname: '/word/[id]', params: { id, from: 'album' } });
  }

  const start = page * ON_PAGE;
  return (
    <View style={styles.screen}>
      <Hills />
      <Text accessibilityRole="header" style={styles.title}>
        Moje riječi
      </Text>
      <View style={styles.cards}>
        {made.slice(start, start + ON_PAGE).map((word) => (
          <WordCard key={word.id} word={word} onOpen={() => openWord(word.id)} />
        ))}
      </View>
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
      {start + ON_PAGE < made.length && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sljedeća stranica"
          onPress={() => turnTo(page + 1)}
          style={({ pressed }) => [styles.arrow, styles.next, pressed && styles.pressed]}
        >
          <Arrow color="#12304A" />
        </Pressable>
      )}
      <HomeButton to="/letters" label="Natrag na slova" />
    </View>
  );
}

function WordCard({ word, onOpen }: { word: Word; onOpen: () => void }) {
  const text = word.glyphs.join('');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={text}
      onPress={onOpen}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.scene}>
        <WordScene word={word.id} finished still />
      </View>
      <Text numberOfLines={1} style={styles.word}>
        {text}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#BFE4F2' },
  title: {
    position: 'absolute',
    left: 132,
    top: 24,
    fontFamily: 'Baloo2_700Bold',
    fontSize: 52,
    lineHeight: 66,
    color: '#12304A',
  },
  cards: {
    position: 'absolute',
    left: 56,
    top: 132,
    width: 1168, // four cards
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 24,
  },
  card: {
    width: 274,
    height: 240,
    paddingTop: 12,
    borderRadius: 28,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  pressed: { transform: [{ scale: 0.96 }] },
  scene: {
    width: 250,
    height: 143,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#EAF3EC',
  },
  word: {
    width: 250,
    fontFamily: 'Baloo2_700Bold',
    fontSize: 44,
    lineHeight: 85, // the rest of the card, so the word is in its middle
    textAlign: 'center',
    color: '#12304A',
  },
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
  toLeft: { transform: [{ rotate: '180deg' }] },
});
