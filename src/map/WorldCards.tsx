import { Pressable, StyleSheet, Text, View } from 'react-native';

import { isOpen, WORLDS, type LettersMap, type World } from './lettersMap';
import { Bounce } from './Moves';

type Props = {
  map: LettersMap;
  shown: World;
  waiting: string[]; // names of the worlds with a robot part or a sleeping robot that waits
  bounces: boolean; // the card of the current world, before the map moves there
  onShow: (world: World) => void;
};

/**
 * All seven worlds with their letters. The shown world is dark, the current one has a yellow frame
 * and finished letters are green. A yellow dot means that something waits in its workshop. A tap shows a
 * world, if it is open.
 */
export function WorldCards({ map, shown, waiting, bounces, onShow }: Props) {
  return (
    <View style={styles.row}>
      {WORLDS.map((world) => {
        const { name, letters } = world;
        const isShown = name === shown.name;
        const open = isOpen(world, map);
        const color = isShown ? '#FFFFFF' : '#12304A';
        return (
          <View key={name} style={styles.place}>
            <Bounce on={bounces && name === map.world.name}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Svijet ${name}`}
                accessibilityState={{ selected: isShown }}
                disabled={!open}
                onPress={() => onShow(world)}
                style={({ pressed }) => [
                  styles.card,
                  isShown && styles.shown,
                  name === map.world.name && styles.current,
                  !open && styles.closed,
                  pressed && styles.pressed,
                ]}
              >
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
                {waiting.includes(name) && (
                  <View style={[styles.dot, name === map.world.name && styles.dotOnCurrent]} />
                )}
              </Pressable>
            </Bounce>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  // Ends at 732: the navigation bar covers the screen from 740 down.
  row: { position: 'absolute', left: 32, right: 32, top: 656, flexDirection: 'row', gap: 12 },
  place: { flex: 1 },
  card: {
    height: 76,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  shown: { backgroundColor: '#12304A' },
  current: { borderWidth: 5, borderColor: '#FFC533' },
  closed: { opacity: 0.6 },
  pressed: { transform: [{ scale: 0.96 }] },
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
  // On the corner, half outside: inside it would cover the end of "Zmajevo brdo".
  dot: {
    position: 'absolute',
    right: -8,
    top: -8,
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: '#12304A',
    backgroundColor: '#FFC533',
  },
  dotOnCurrent: { right: -13, top: -13 }, // the same place: it counts from inside the frame
  done: { backgroundColor: '#1F8A6D', color: '#FFFFFF' },
});
