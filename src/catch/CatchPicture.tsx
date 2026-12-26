import { StyleSheet, Text, View } from 'react-native';

const BALLOONS = [
  { letter: 'A', left: 46, top: 36, color: '#F7A8B8' },
  { letter: 'M', left: 136, top: 22, color: '#FFC533' },
  { letter: 'O', left: 226, top: 40, color: '#7FB9DC' },
];

/** The picture of "Ulovi slovo!" on its card, 340 x 180: see docs/design/Igre.dc.html. */
export function CatchPicture() {
  return (
    <View style={styles.picture}>
      {BALLOONS.map(({ letter, left, top, color }) => (
        <View key={letter} style={[styles.place, { left, top }]}>
          <View style={[styles.balloon, { backgroundColor: color }]}>
            <Text style={styles.letter}>{letter}</Text>
          </View>
          <View style={styles.string} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  picture: { width: 340, height: 180, borderRadius: 22, backgroundColor: '#EAF3EC' },
  place: { position: 'absolute', alignItems: 'center' },
  balloon: {
    width: 73,
    height: 73,
    borderRadius: 36.5,
    borderWidth: 5,
    borderColor: '#34495A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  string: { width: 3, height: 44, backgroundColor: '#34495A' },
  letter: { fontFamily: 'Baloo2_700Bold', fontSize: 37, lineHeight: 47, color: '#12304A' },
});
