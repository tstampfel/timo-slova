import { useIsFocused, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { letters } from '../content/letters';
import { words } from '../content/words';
import { listenWriteOpen } from '../src/engine/listenWrite';
import { LETTER_ORDER, madeWords } from '../src/engine/session';
import { AlbumButton } from '../src/map/AlbumButton';
import { GameCard } from '../src/map/GameCard';
import { LetterPath } from '../src/map/LetterPath';
import { lettersMap, type LettersMap } from '../src/map/lettersMap';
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
  album: madeWords(progress, words).length > 0,
  listenWrite: listenWriteOpen(progress, letters, canSay), // the game has its card
});

export default function LettersScreen() {
  const router = useRouter();
  const map = useMap(toMap);
  const justOpened = useJustOpened(useIsFocused()); // a late tap of the child must not open the word

  function startSession([glyph, ...rest]: string[]) {
    router.navigate({ pathname: '/lesson/[glyph]', params: { glyph, rest: rest.join() } });
  }

  function openWord(id: string) {
    if (!justOpened()) router.navigate({ pathname: '/word/[id]', params: { id } });
  }

  function openListenWrite() {
    if (!justOpened()) router.navigate('/listen-write');
  }

  function openAlbum() {
    if (!justOpened()) router.navigate('/words');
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
          {map.word && <WordStar onPress={() => openWord(map.word!.id)} />}
          {map.album && <AlbumButton onOpen={openAlbum} />}
          {map.listenWrite && (
            <View style={[styles.game, map.album && styles.besideAlbum]}>
              <GameCard name="Slušaj i napiši" icon={LOUDSPEAKER} onOpen={openListenWrite} />
            </View>
          )}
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
  game: { position: 'absolute', right: 32, top: 24 }, // beside the title, above the path
  besideAlbum: { right: 144 },
  dots: { flexDirection: 'row', gap: 8 },
  dot: { width: 24, height: 24, borderRadius: 12, borderWidth: 3, borderColor: '#12304A' },
  doneDot: { borderColor: '#F0563F', backgroundColor: '#F0563F' },
  countText: { fontFamily: 'Baloo2_700Bold', fontSize: 28, lineHeight: 40, color: '#12304A' },
});
