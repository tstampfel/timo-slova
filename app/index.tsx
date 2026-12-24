import { Link, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { Timo } from '../src/timo/Timo';
import { Hills } from '../src/ui/Hills';

// Sizes and colours from docs/design/Pocetak.dc.html, on its 1280 x 800 screen.

export default function StartScreen() {
  const router = useRouter();

  return (
    <View style={styles.screen}>
      <Hills />
      <Text accessibilityRole="header" style={styles.title}>
        Što ćemo danas učiti?
      </Text>
      <View style={styles.row}>
        <Door
          label="SLOVA"
          color="#1F8A6D"
          labelColor="#FFFFFF"
          tiles={[
            ['A', '#C2402C'],
            ['M', '#1F6E8A'],
            ['O', '#8A5A12'],
          ]}
          onPress={() => router.navigate('/letters')}
        />
        <BobbingTimo />
        <Door
          label="BROJEVI"
          color="#FFC533"
          labelColor="#12304A"
          tiles={[
            ['1', '#1F6E8A'],
            ['2', '#C2402C'],
            ['3', '#17735A'],
          ]}
          onPress={() => router.navigate('/numbers')}
        />
      </View>
      {/* TEMPORARY (#32): #10 removes this link and app/ink-tryout.tsx. */}
      <Link href="/ink-tryout" style={styles.tryout}>
        Proba pisanja
      </Link>
    </View>
  );
}

type DoorProps = {
  label: string;
  color: string;
  labelColor: string;
  tiles: [text: string, color: string][];
  onPress: () => void;
};

function Door({ label, color, labelColor, tiles, onPress }: DoorProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.door, { backgroundColor: color }, pressed && styles.pressed]}
    >
      <View style={styles.tiles}>
        {tiles.map(([text, tileColor]) => (
          <View key={text} style={styles.tile}>
            <Text style={[styles.tileText, { color: tileColor }]}>{text}</Text>
          </View>
        ))}
      </View>
      <Text style={[styles.doorLabel, { color: labelColor }]}>{label}</Text>
    </Pressable>
  );
}

function BobbingTimo() {
  const y = useSharedValue(0);
  const bob = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));

  useEffect(() => {
    y.set(
      withRepeat(withTiming(-8, { duration: 1800, easing: Easing.inOut(Easing.quad) }), -1, true),
    );
  }, [y]);

  return (
    <Animated.View style={[styles.timo, bob]}>
      <Timo mood="encourage" letter="?" />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', backgroundColor: '#BFE4F2' },
  title: {
    marginTop: 72,
    fontFamily: 'Baloo2_700Bold',
    fontSize: 64,
    lineHeight: 80,
    color: '#12304A',
  },
  row: { flexDirection: 'row', gap: 36, marginTop: 98 },
  door: {
    width: 400,
    height: 360,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 28,
  },
  pressed: { transform: [{ scale: 0.96 }] },
  tiles: { flexDirection: 'row', gap: 14 },
  tile: {
    width: 104,
    height: 124,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  tileText: { fontFamily: 'Baloo2_700Bold', fontSize: 88, lineHeight: 110 },
  doorLabel: { fontFamily: 'Baloo2_700Bold', fontSize: 64, lineHeight: 72 },
  // His raised claws reach past this box into the gaps, so nothing here may clip.
  timo: { width: 280, marginTop: 66 },
  // The tablet's navigation bar covers the bottom 60.
  tryout: { position: 'absolute', right: 24, bottom: 68, padding: 16, fontSize: 20 },
});
