import { useIsFocused, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GameCard } from '../src/map/GameCard';
import { MachineCard } from '../src/map/MachineCard';
import { numbersMap, ROWS } from '../src/map/numbersMap';
import { NumberWheel } from '../src/map/NumberWheel';
import { useMap } from '../src/map/useMap';
import { BobbingTimo } from '../src/timo/BobbingTimo';
import { HomeButton } from '../src/ui/HomeButton';
import { useJustOpened } from '../src/ui/useJustOpened';

// Sizes and colours from docs/design/BrojeviKarta.dc.html, on its 1280 x 800 screen.
// The tablet's navigation bar covers the bottom 60, so everything that matters ends above 740.

export default function NumbersScreen() {
  const router = useRouter();
  const map = useMap(numbersMap);
  const justOpened = useJustOpened(useIsFocused()); // the counting screen has its "Dalje" over the wheels

  function open([value, ...rest]: number[]) {
    if (justOpened()) return;
    router.navigate({ pathname: '/number/[value]', params: { value, rest: rest.join() } });
  }

  function openGame(path: '/how-many' | '/which-missing') {
    if (!justOpened()) router.navigate(path);
  }

  function openMachine() {
    if (!justOpened()) router.navigate('/machine');
  }

  return (
    <View style={styles.screen}>
      <View style={styles.floor} />
      <Text accessibilityRole="header" style={styles.title}>
        Timova radionica brojeva
      </Text>
      {map && (
        <>
          {/* As on the letters map, Timo starts the session, also when no number is yellow. */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Timo"
            onPress={() => open(map.session)}
            style={({ pressed }) => [styles.timo, pressed && styles.pressed]}
          >
            <BobbingTimo mood="show" letter={String(map.session[0])} />
          </Pressable>
          <View style={styles.numbers}>
            {ROWS.map((row) => (
              <View key={row[0]} style={styles.row}>
                {row.map((value) => (
                  <NumberWheel
                    key={value}
                    value={value}
                    status={map.status(value)}
                    onOpen={() => open(map.status(value) === 'next' ? map.session : [value])}
                  />
                ))}
                {/* The cards of the games stand beside 0, each only when its game is open. */}
                {row.includes(0) && map.howMany && (
                  <GameCard name="Koliko ih je?" onOpen={() => openGame('/how-many')} />
                )}
                {row.includes(0) && map.whichMissing && (
                  <GameCard name="Koji nedostaje?" onOpen={() => openGame('/which-missing')} />
                )}
                {row.includes(0) && map.machine && <MachineCard onOpen={openMachine} />}
              </View>
            ))}
          </View>
        </>
      )}
      <HomeButton />
    </View>
  );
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
  // His raised claws reach past this box, so nothing here may clip.
  timo: { position: 'absolute', left: 36, top: 366, width: 250 },
  pressed: { transform: [{ scale: 0.96 }] },
  // The free space: right of Timo, from below the title down to the floor.
  numbers: {
    position: 'absolute',
    left: 286,
    right: 0,
    top: 94,
    height: 586,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 35 },
});
