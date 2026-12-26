import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { words } from '../content/words';
import { madeWords } from '../src/engine/session';
import { useMap } from '../src/map/useMap';
import { finishGame } from '../src/storage/currentProgress';
import type { Progress, Word } from '../src/types';
import { Hills } from '../src/ui/Hills';
import { HomeButton } from '../src/ui/HomeButton';
import { usePages } from '../src/ui/usePages';
import { WordScene } from '../src/word/WordScene';

// Sizes on the 1280 x 800 screen. Everything ends above 732, as on the letters map.

const ON_PAGE = 8;
const toAlbum = (progress: Progress) => madeWords(progress, words);

/** The album: the child picks a finished word and writes it again. It stays open below the word. */
export default function WordsScreen() {
  const router = useRouter();
  const made = useMap(toAlbum) ?? [];
  const { shown, arrows, takesTap } = usePages(made, ON_PAGE);
  // Opening the album is all there is to play, so its card on the page "Igre" is no longer new.
  useEffect(() => {
    finishGame('words');
  }, []);

  function openWord(id: string) {
    if (takesTap()) router.navigate({ pathname: '/word/[id]', params: { id, from: 'album' } });
  }

  return (
    <View style={styles.screen}>
      <Hills />
      <Text accessibilityRole="header" style={styles.title}>
        Moje riječi
      </Text>
      <View style={styles.cards}>
        {shown.map((word) => (
          <WordCard key={word.id} word={word} onOpen={() => openWord(word.id)} />
        ))}
      </View>
      {arrows}
      <HomeButton to="/letter-games" label="Natrag na igre" />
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
});
