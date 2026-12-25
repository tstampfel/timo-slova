import { useIsFocused, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { letters } from '../content/letters';
import { words } from '../content/words';
import { listenWriteOpen } from '../src/engine/listenWrite';
import { LETTER_ORDER } from '../src/engine/session';
import { GameCard } from '../src/map/GameCard';
import { LetterPath } from '../src/map/LetterPath';
import { lettersMap, type LettersMap, type World } from '../src/map/lettersMap';
import { Scenery } from '../src/map/Scenery';
import { useMap } from '../src/map/useMap';
import { WordStar } from '../src/map/WordStar';
import { WorldCards } from '../src/map/WorldCards';
import type { Progress } from '../src/types';
import { HomeButton } from '../src/ui/HomeButton';
import { LOUDSPEAKER } from '../src/ui/ListenButton';
import { useJustOpened } from '../src/ui/useJustOpened';
import { canSay } from '../src/voice/canSay';

// Sizes and colours from docs/design/Home.dc.html, on its 1280 x 800 screen.

const available = letters.map(({ id }) => id);
const toMap = (progress: Progress) => ({
  ...lettersMap(progress, available, words),
  listenWrite: listenWriteOpen(progress, letters, canSay), // the game has its card
});

export default function LettersScreen() {
  const router = useRouter();
  const map = useMap(toMap);
  const justOpened = useJustOpened(useIsFocused()); // a late tap of the child must not open anything
  // The world the child has picked, also while its letter is played. Without one, the current world.
  const [picked, setPicked] = useState<World>();
  const shown = picked ?? map?.world;

  function startSession([glyph, ...rest]: string[]) {
    setPicked(undefined);
    router.navigate({ pathname: '/lesson/[glyph]', params: { glyph, rest: rest.join() } });
  }

  /** A finished letter alone. Its lesson may change the current world, but not the shown one. */
  function openLetter(glyph: string) {
    if (justOpened()) return;
    setPicked(shown);
    router.navigate({ pathname: '/lesson/[glyph]', params: { glyph } });
  }

  function showWorld(world: World) {
    if (!justOpened()) setPicked(world);
  }

  function openWord(id: string) {
    if (!justOpened()) router.navigate({ pathname: '/word/[id]', params: { id } });
  }

  function openListenWrite() {
    if (!justOpened()) router.navigate('/listen-write');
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
          {map.word && <WordStar onPress={() => openWord(map.word!.id)} />}
          {map.listenWrite && (
            <View style={styles.game}>
              <GameCard name="Slušaj i napiši" icon={LOUDSPEAKER} onOpen={openListenWrite} />
            </View>
          )}
          <LetterPath
            map={map}
            shown={shown}
            onStart={() => startSession(map.session)}
            onPick={openLetter}
          />
        </>
      )}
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
  game: { position: 'absolute', right: 32, top: 24 }, // beside the title, above the path
  dots: { flexDirection: 'row', gap: 8 },
  dot: { width: 24, height: 24, borderRadius: 12, borderWidth: 3, borderColor: '#12304A' },
  doneDot: { borderColor: '#F0563F', backgroundColor: '#F0563F' },
  countText: { fontFamily: 'Baloo2_700Bold', fontSize: 28, lineHeight: 40, color: '#12304A' },
});
