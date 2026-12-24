import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { letters } from '../content/letters';
import { LETTER_ORDER } from '../src/engine/session';
import { LetterPath } from '../src/map/LetterPath';
import { lettersMap, type LettersMap } from '../src/map/lettersMap';
import { readProgress } from '../src/map/readProgress';
import { Scenery } from '../src/map/Scenery';
import { WorldCards } from '../src/map/WorldCards';
import { HomeButton } from '../src/ui/HomeButton';

// Sizes and colours from docs/design/Home.dc.html, on its 1280 x 800 screen.

const available = letters.map(({ id }) => id);

export default function LettersScreen() {
  const router = useRouter();
  const [map, setMap] = useState<LettersMap>();

  // On every visit, so a letter finished a moment ago is marked.
  useFocusEffect(
    useCallback(() => {
      let left = false;
      readProgress().then((progress) => {
        if (!left) setMap(lettersMap(progress, available));
      });
      return () => {
        left = true;
      };
    }, []),
  );

  // TEMPORARY until #10 is merged: then open /lesson/[glyph] with the first letter, play the
  // rest of the session after it, and delete app/lesson-soon.tsx.
  function startSession([letter]: string[]) {
    router.navigate({ pathname: '/lesson-soon', params: { letter } });
  }

  return (
    <View style={styles.screen}>
      <Scenery rocket={map?.world.name === 'Raketa'} />
      <Text accessibilityRole="header" style={styles.title}>
        Pomozi Timu pronaći slova!
      </Text>
      {map && (
        <>
          <Count map={map} />
          <WorldCards map={map} />
          <LetterPath map={map} onStart={() => startSession(map.session)} />
        </>
      )}
      <HomeButton />
    </View>
  );
}

/** One dot for each letter of the shown world, and the number of all finished letters. */
function Count({ map }: { map: LettersMap }) {
  return (
    <View style={styles.count}>
      <View style={styles.dots}>
        {map.world.letters.map((letter) => (
          <View key={letter} style={[styles.dot, map.done.includes(letter) && styles.doneDot]} />
        ))}
      </View>
      <Text style={styles.countText}>
        {map.done.length} od {LETTER_ORDER.length} slova
      </Text>
    </View>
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
  count: {
    position: 'absolute',
    left: 132,
    top: 94,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  dots: { flexDirection: 'row', gap: 8 },
  dot: { width: 24, height: 24, borderRadius: 12, borderWidth: 3, borderColor: '#12304A' },
  doneDot: { borderColor: '#F0563F', backgroundColor: '#F0563F' },
  countText: { fontFamily: 'Baloo2_700Bold', fontSize: 28, lineHeight: 40, color: '#12304A' },
});
