import { type Href, useIsFocused } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { letters } from '../content/letters';
import { words } from '../content/words';
import { LETTER_ORDER } from '../src/engine/session';
import { LetterPath } from '../src/map/LetterPath';
import { lettersMap, type LettersMap, type World } from '../src/map/lettersMap';
import { MapGames } from '../src/map/MapGames';
import { Scenery } from '../src/map/Scenery';
import { useLeaveFor } from '../src/map/useLeaveFor';
import { useMap } from '../src/map/useMap';
import { WordStar } from '../src/map/WordStar';
import { WorldCards } from '../src/map/WorldCards';
import type { Progress } from '../src/types';
import { HomeButton } from '../src/ui/HomeButton';
import { useJustOpened } from '../src/ui/useJustOpened';

// Sizes and colours from docs/design/Home.dc.html, on its 1280 x 800 screen.

const available = letters.map(({ id }) => id);
const toMap = (progress: Progress) => lettersMap(progress, available, words);

export default function LettersScreen() {
  const map = useMap(toMap);
  const justOpened = useJustOpened(useIsFocused()); // a late tap of the child must not open anything
  const { leaving, leaveFor } = useLeaveFor();
  // The world the child has picked, also while its letter is played. Without one, the current world.
  const [picked, setPicked] = useState<World>();
  const shown = picked ?? map?.world;

  /** Not for a late tap. For everything on the map except Timo and the yellow letter. */
  const open = (href: Href) => !justOpened() && leaveFor(href);

  function startSession([glyph, ...rest]: string[]) {
    const params = { glyph, rest: rest.join() };
    if (leaveFor({ pathname: '/lesson/[glyph]', params })) setPicked(undefined);
  }

  /** A finished letter alone. Its lesson may change the current world, but not the shown one. */
  function openLetter(glyph: string) {
    if (open({ pathname: '/lesson/[glyph]', params: { glyph } })) setPicked(shown);
  }

  function showWorld(world: World) {
    if (!leaving.current && !justOpened()) setPicked(world);
  }

  return (
    <View style={styles.screen}>
      <Scenery rocket={shown?.name === 'Raketa'} />
      <Text accessibilityRole="header" style={styles.title}>
        Pomozi Timu pronaći slova!
      </Text>
      {map && shown && (
        <>
          <Count map={map} shown={shown} />
          <WorldCards map={map} shown={shown} onShow={showWorld} />
          {map.word && (
            <WordStar
              onPress={() => open({ pathname: '/word/[id]', params: { id: map.word!.id } })}
            />
          )}
          <LetterPath
            map={map}
            shown={shown}
            onStart={() => startSession(map.session)}
            onPick={openLetter}
          />
        </>
      )}
      <MapGames section="letters" onOpen={open} />
      <HomeButton />
    </View>
  );
}

/** One dot for each letter of the shown world, and the number of all finished letters. */
function Count({ map, shown }: { map: LettersMap; shown: World }) {
  return (
    <View style={styles.count}>
      <View style={styles.dots}>
        {shown.letters.map((letter) => (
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
