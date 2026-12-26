import { type Href, useIsFocused } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { voiceLines } from '../content/voice-lines';
import { Bubble, MapTimo, StartButton } from '../src/map/Invitation';
import {
  NUMBERS,
  NUMBERS_ARROWS,
  NUMBERS_START_LEFT,
  NUMBERS_TIMO,
  START,
} from '../src/map/layout';
import { MachineCard } from '../src/map/MachineCard';
import { MapGames } from '../src/map/MapGames';
import {
  numbersMap,
  type NumbersMap,
  numbersShow,
  type NumberStatus,
  pageOf,
  PAGES,
} from '../src/map/numbersMap';
import { NumberWheel } from '../src/map/NumberWheel';
import { useGameOffer } from '../src/map/useGameOffer';
import { useInvitation } from '../src/map/useInvitation';
import { useLeaveFor } from '../src/map/useLeaveFor';
import { useMap } from '../src/map/useMap';
import { useShow } from '../src/map/useShow';
import { HomeButton } from '../src/ui/HomeButton';
import { PageArrow } from '../src/ui/PageArrow';
import { useJustOpened } from '../src/ui/useJustOpened';

// Sizes and colours from docs/design/BrojeviKarta.dc.html, on its 1280 x 800 screen.
// The tablet's navigation bar covers the bottom 60, so everything that matters ends above 740.

export default function NumbersScreen() {
  const map = useMap(numbersMap);
  const justOpened = useJustOpened(useIsFocused()); // the counting screen has its "Dalje" over the wheels

  const { leaving, leaveFor } = useLeaveFor();
  const begun = useShow(useMemo(() => (map ? numbersShow(map) : []), [map]));
  const fresh = map?.finished !== undefined;
  // The page the child has picked, also while a number of it is played. Without one, the page of the
  // next number; after a lesson the map moves there only when that number pops up.
  const [picked, setPicked] = useState<number>();
  const nextPage = map?.session.length ? pageOf(map.session[0]) : 0;
  const page = picked ?? (fresh && !begun('pop') ? pageOf(map!.finished!) : nextPage);
  const hasNext = map?.yellow !== undefined;
  const again = hasNext && map.done.includes(map.yellow!);
  const line = hasNext ? (again ? 'again-number' : 'next-number') : undefined;
  const games = useGameOffer('numbers');
  const [taps, setTaps] = useState(0);
  const waving = useInvitation({
    visit: map,
    line,
    ready: !!map && begun('hop') && (!hasNext || page === nextPage), // he says "Dodirni ga!"
    repeat: fresh,
    offer: games.makeOffer,
    taps,
  });

  const open = (href: Href) => !justOpened() && leaveFor(href);

  /** After the session the map shows the page of the next number, after a single one the same page. */
  function openNumbers([value, ...rest]: number[], alone = false) {
    const params = { value, rest: rest.join() };
    if (open({ pathname: '/number/[value]', params })) setPicked(alone ? page : undefined);
  }

  function turnTo(next: number) {
    if (!leaving.current && !justOpened()) setPicked(next);
  }

  return (
    <View style={styles.screen} onTouchStart={() => setTaps((count) => count + 1)}>
      <View style={styles.floor} />
      <Text accessibilityRole="header" style={styles.title}>
        Timova radionica brojeva
      </Text>
      {map && (
        <>
          {/* As on the letters map, Timo starts the session, also when no number is yellow. */}
          <MapTimo
            at={NUMBERS_TIMO}
            width={NUMBERS_TIMO.width}
            letter={String(map.session[0])}
            hops={fresh && begun('hop')}
            waving={waving}
            onPress={() => openNumbers(map.session)}
          />
          {/* Not before the hop: he would jump into his bubble. */}
          {line && begun('start') && (
            <>
              {/* The card of an offered game takes its place. */}
              {!games.offered && page === nextPage && (
                <View style={styles.bubblePlace}>
                  <Bubble text={voiceLines[line].text} style={styles.bubble} />
                </View>
              )}
              <StartButton
                fresh={fresh}
                onPress={() => openNumbers(map.session)}
                style={styles.start}
              />
            </>
          )}
          <View style={styles.numbers}>
            {PAGES[page].map((row) => (
              <View key={row[0]} style={styles.row}>
                {row.map((value) => (
                  <NumberWheel
                    key={value}
                    value={value}
                    status={map.status(value)}
                    look={lookOf(value, map, begun)}
                    popped={value === map.yellow && begun('pop')}
                    fresh={fresh}
                    bounces={value === map.finished && begun('bounce')}
                    onOpen={() =>
                      map.status(value) === 'next'
                        ? openNumbers(map.session)
                        : openNumbers([value], true)
                    }
                  />
                ))}
                {row.includes(0) && map.machine && <MachineCard onOpen={() => open('/machine')} />}
              </View>
            ))}
          </View>
          {page > 0 && (
            <PageArrow to="back" onPress={() => turnTo(page - 1)} style={NUMBERS_ARROWS.back} />
          )}
          {page + 1 < map.pages && (
            <PageArrow to="next" onPress={() => turnTo(page + 1)} style={NUMBERS_ARROWS.next} />
          )}
        </>
      )}
      <MapGames section="numbers" games={games} onOpen={open} />
      <HomeButton />
    </View>
  );
}

/** During the show after a lesson a number looks as before until its step comes. */
function lookOf(value: number, map: NumbersMap, begun: ReturnType<typeof useShow>): NumberStatus {
  if (value === map.finished && !begun('bounce')) return 'next';
  if (value === map.yellow && !begun('pop')) return map.done.includes(value) ? 'done' : 'later';
  return map.status(value);
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F3DDB3' },
  floor: {
    position: 'absolute',
    top: 680,
    bottom: 0,
    left: 0,
    right: 0,
    borderTopWidth: 14,
    borderColor: '#8F6637',
    backgroundColor: '#B98A55',
  },
  title: {
    position: 'absolute',
    left: 132,
    top: 28,
    fontFamily: 'Baloo2_700Bold',
    fontSize: 52,
    lineHeight: 66,
    color: '#12304A',
  },
  // Timo's column: his bubble, he, and "Kreni!", all left of the numbers.
  bubblePlace: { position: 'absolute', left: 15, top: 100, width: 280, height: 154 },
  bubble: { left: 0, right: 0, bottom: 0 },
  start: { left: NUMBERS_START_LEFT, top: START.top },
  // The free space: right of Timo, from below the button "Igre" down to the floor.
  numbers: {
    position: 'absolute',
    left: NUMBERS.left,
    right: 0,
    top: NUMBERS.top,
    alignItems: 'center',
    gap: NUMBERS.rowGap,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: NUMBERS.gap },
});
