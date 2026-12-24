import { StyleSheet, Text, View } from 'react-native';

import { WORLDS, type LettersMap } from './lettersMap';

/** All seven worlds with their letters. The shown world is dark, finished letters are green. */
export function WorldCards({ map }: { map: LettersMap }) {
  return (
    <View style={styles.row}>
      {WORLDS.map(({ name, letters }) => {
        const color = name === map.world.name ? '#FFFFFF' : '#12304A';
        return (
          <View key={name} style={[styles.card, name === map.world.name && styles.shown]}>
            <Text style={[styles.name, { color }]}>{name}</Text>
            <View style={styles.letters}>
              {letters.map((letter) => (
                <Text
                  key={letter}
                  style={[styles.letter, { color }, map.done.includes(letter) && styles.done]}
                >
                  {letter}
                </Text>
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  // Ends at 732: the navigation bar covers the screen from 740 down.
  row: { position: 'absolute', left: 32, right: 32, top: 656, flexDirection: 'row', gap: 12 },
  card: {
    flex: 1,
    height: 76,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  shown: { backgroundColor: '#12304A' },
  name: { fontFamily: 'Baloo2_700Bold', fontSize: 22, lineHeight: 30 },
  letters: { flexDirection: 'row', gap: 2 },
  letter: {
    minWidth: 25,
    paddingHorizontal: 4,
    borderRadius: 13,
    textAlign: 'center',
    fontFamily: 'Baloo2_700Bold',
    fontSize: 18,
    lineHeight: 26,
  },
  done: { backgroundColor: '#1F8A6D', color: '#FFFFFF' },
});
