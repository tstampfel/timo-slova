import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { numbersMap, ROWS } from '../src/map/numbersMap';
import { NumberWheel } from '../src/map/NumberWheel';
import { useMap } from '../src/map/useMap';
import { BobbingTimo } from '../src/timo/BobbingTimo';
import { HomeButton } from '../src/ui/HomeButton';

// Sizes and colours from docs/design/BrojeviKarta.dc.html, on its 1280 x 800 screen.
// The tablet's navigation bar covers the bottom 60, so everything that matters ends above 740.

export default function NumbersScreen() {
  const router = useRouter();
  const map = useMap(numbersMap);

  return (
    <View style={styles.screen}>
      <View style={styles.floor} />
      <Text accessibilityRole="header" style={styles.title}>
        Timova radionica brojeva
      </Text>
      {map && (
        <>
          <View style={styles.timo}>
            <BobbingTimo mood="show" letter={String(map.first)} />
          </View>
          {ROWS.map((row, r) =>
            row.map((value, i) => (
              <NumberWheel
                key={value}
                value={value}
                status={map.status(value)}
                x={320 + i * 195}
                y={124 + r * 172}
                // Straight to counting, until the number lesson (#23) comes before it.
                onOpen={() => router.navigate(`/count/${value}`)}
              />
            )),
          )}
        </>
      )}
      <Games />
      <HomeButton />
    </View>
  );
}

/** The games of the workshop. They are only a picture until #24 and #25. */
function Games() {
  return (
    <View style={styles.games} pointerEvents="none">
      <Text style={styles.game}>Koliko ih je?</Text>
      <Text style={styles.game}>Koji nedostaje?</Text>
    </View>
  );
}

const text = { fontFamily: 'Baloo2_700Bold', color: '#12304A' };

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
  title: { ...text, position: 'absolute', left: 132, top: 28, fontSize: 52, lineHeight: 66 },
  // His raised claws reach past this box, so nothing here may clip.
  timo: { position: 'absolute', left: 36, top: 366, width: 250 },
  games: { position: 'absolute', left: 520, top: 516, flexDirection: 'row', gap: 20 },
  game: {
    ...text,
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 30,
    backgroundColor: '#FFFFFF',
    fontSize: 30,
    lineHeight: 36,
  },
});
