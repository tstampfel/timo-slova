import { type Href, useIsFocused } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { letters } from '../content/letters';
import { words } from '../content/words';
import { LETTER_ORDER } from '../src/engine/session';
import { LetterPath } from '../src/map/LetterPath';
import { ROAD_PARTS } from '../src/map/layout';
import {
  lettersMap,
  type LettersMap,
  lettersShow,
  type World,
  WORLDS,
} from '../src/map/lettersMap';
import { MapGames } from '../src/map/MapGames';
import { Scenery } from '../src/map/Scenery';
import { useGameOffer } from '../src/map/useGameOffer';
import { useInvitation } from '../src/map/useInvitation';
import { useLeaveFor } from '../src/map/useLeaveFor';
import { useMap } from '../src/map/useMap';
import { useShow } from '../src/map/useShow';
import { WordStar } from '../src/map/WordStar';
import { WorldCards } from '../src/map/WorldCards';
import type { Progress } from '../src/types';
import { HomeButton } from '../src/ui/HomeButton';
import { RobotCard } from '../src/robot/RobotCard';
import { isAsleep, partsOn, waitingLetters } from '../src/robot/parts';
import { useJustOpened } from '../src/ui/useJustOpened';

// Sizes and colours from docs/design/Home.dc.html, on its 1280 x 800 screen.

const available = letters.map(({ id }) => id);
const names = (worlds: World[]) => worlds.map(({ name }) => name);
const toMap = (progress: Progress, last?: LettersMap) => ({
  ...lettersMap(progress, available, words, last),
  robots: Object.fromEntries(WORLDS.map((world) => [world.name, partsOn(world, progress)])),
  awake: progress.robotsAwake ?? [],
  asleep: names(WORLDS.filter((world) => isAsleep(world, progress))),
  // Something waits in the workshop: a part, or a robot that has not woken up yet.
  waiting: names(
    WORLDS.filter(
      (world) => waitingLetters(world, progress).length > 0 || isAsleep(world, progress),
    ),
  ),
});

export default function LettersScreen() {
  const map = useMap(toMap);
  const justOpened = useJustOpened(useIsFocused()); // a late tap of the child must not open anything
  const { leaving, leaveFor } = useLeaveFor();
  const [taps, setTaps] = useState(0);
  // The world the child has picked, also while its letter is played. Without one, the current world.
  const [picked, setPicked] = useState<World>();
  // After a lesson, the map moves to the current world only when the next letter pops up.
  const begun = useShow(useMemo(() => (map ? lettersShow(map) : []), [map]));
  const finished = begun('pop') ? undefined : map?.finished;
  const lastWorld = finished && WORLDS.find((world) => world.letters.includes(finished));
  const shown = picked ?? (lastWorld || map?.world);

  const yellow = map?.yellow;
  const line = yellow && (map.done.includes(yellow) ? 'again-letter' : 'next-letter');
  const games = useGameOffer('letters');
  const waving = useInvitation({
    visit: map,
    line,
    ready: !!map && begun('hop') && shown?.name === map.world.name,
    repeat: !!map?.finished,
    offer: games.makeOffer,
    taps,
  });

  /** Not for a late tap. */
  const open = (href: Href) => !justOpened() && leaveFor(href);

  function startSession([glyph, ...rest]: string[]) {
    const params = { glyph, rest: rest.join() };
    if (open({ pathname: '/lesson/[glyph]', params })) setPicked(undefined);
  }

  /** A finished letter alone. Its lesson may change the current world, but not the shown one. */
  function openLetter(glyph: string) {
    if (open({ pathname: '/lesson/[glyph]', params: { glyph } })) setPicked(shown);
  }

  /**
   * The workshop of the shown world, or the waking of its robot if that is what waits there. The map
   * still shows that world afterwards.
   */
  function openWorkshop() {
    const world = shown!.name;
    const pathname = map!.asleep.includes(world) ? '/robot/[world]' : '/workshop/[world]';
    if (open({ pathname, params: { world } })) setPicked(shown);
  }

  function showWorld(world: World) {
    if (world.name === shown?.name) return; // picked, it would stop the move to the next world
    if (!leaving.current && !justOpened()) setPicked(world);
  }

  return (
    <View style={styles.screen} onTouchStart={() => setTaps((count) => count + 1)}>
      <Scenery
        world={shown?.name ?? ''}
        filled={map && shown ? filledRoad(map, shown, begun('path')) : 0}
      />
      <Text accessibilityRole="header" style={styles.title}>
        Pomozi Timu pronaći slova!
      </Text>
      {map && shown && (
        <>
          <Count map={map} shown={shown} />
          <WorldCards
            map={map}
            shown={shown}
            waiting={map.waiting}
            bounces={!!lastWorld && begun('card')}
            onShow={showWorld}
          />
          <RobotCard
            world={shown}
            parts={map.robots[shown.name]}
            awake={map.awake.includes(shown.name)}
            waiting={map.waiting.includes(shown.name)}
            onOpen={openWorkshop}
          />
          {map.word && (
            <WordStar
              onPress={() => open({ pathname: '/word/[id]', params: { id: map.word!.id } })}
            />
          )}
          <LetterPath
            map={map}
            shown={shown}
            begun={begun}
            line={games.offered ? undefined : line}
            waving={waving}
            onStart={() => startSession(map.session)}
            onPick={openLetter}
          />
        </>
      )}
      <MapGames section="letters" games={games} onOpen={open} />
      <HomeButton />
    </View>
  );
}

/** The road is filled up to the last finished letter, and then up to the yellow one. */
function filledRoad(map: LettersMap, shown: World, toYellow: boolean): number {
  const last = shown.letters.findLastIndex(
    (letter) => map.done.includes(letter) || (toYellow && letter === map.yellow),
  );
  return ROAD_PARTS[last] ?? 0;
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
