import { StyleSheet, Text, View } from 'react-native';

const CARDS = [
  { letter: 'P', top: 52, color: '#FFC533' },
  { letter: 'S', top: 30, color: '#FFFFFF' },
  { letter: 'A', top: 58, color: '#FFFFFF' },
];

/** The picture of "Složi riječ" on its card: see docs/design/Igre.dc.html. */
export function BuildPicture() {
  return (
    <View style={styles.picture}>
      {CARDS.map(({ letter, top, color }) => (
        <View key={letter} style={[styles.card, { marginTop: top, backgroundColor: color }]}>
          <Text style={styles.letter}>{letter}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  picture: { height: 180, flexDirection: 'row', gap: 12 },
  card: {
    width: 80,
    height: 80,
    borderRadius: 18,
    borderWidth: 5,
    borderColor: '#34495A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  letter: { fontFamily: 'Baloo2_700Bold', fontSize: 52, lineHeight: 66, color: '#12304A' },
});
