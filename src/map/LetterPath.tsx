import { Fragment } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BobbingTimo } from '../timo/BobbingTimo';
import type { LettersMap, World } from './lettersMap';

/** Middle points of the letters on the path of Scenery. A world with fewer letters uses the first ones. */
const SPOTS = [
  { x: 330, y: 560 },
  { x: 480, y: 470 },
  { x: 645, y: 560 },
  { x: 820, y: 476 },
  { x: 980, y: 528 },
];

type LetterPathProps = {
  map: LettersMap;
  shown: World;
  onStart: () => void; // the session
  onPick: (letter: string) => void; // a finished letter alone
};

/**
 * The letters of the shown world. The finished ones, the yellow one and Timo, who stands above the
 * first letter of the session, can be tapped. Any other world than the current one shows only its
 * finished letters.
 */
export function LetterPath({ map, shown, onStart, onPick }: LetterPathProps) {
  const isCurrent = shown.name === map.world.name;
  return shown.letters.map((letter, i) => {
    const { x, y } = SPOTS[i];
    const place = { left: x - 52, top: y - 52 };
    const done = map.done.includes(letter);
    return (
      <Fragment key={letter}>
        {done && letter !== map.yellow && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Slovo ${letter}`}
            onPress={() => onPick(letter)}
            style={({ pressed }) => [styles.circle, styles.done, place, pressed && styles.pressed]}
          >
            <Text style={[styles.letter, styles.doneLetter]}>{letter}</Text>
          </Pressable>
        )}
        {!done && letter !== map.yellow && isCurrent && (
          <View style={[styles.circle, place]}>
            <Text style={styles.letter}>{letter}</Text>
          </View>
        )}
        {letter === map.session[0] && (
          <Start letter={letter} yellow={letter === map.yellow} {...{ x, y, onStart }} />
        )}
      </Fragment>
    );
  });
}

type StartProps = { letter: string; yellow: boolean; x: number; y: number; onStart: () => void };

/** Timo with the yellow letter below him, or Timo alone when there is no yellow letter. */
function Start({ letter, yellow, x, y, onStart }: StartProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={yellow ? `Slovo ${letter}` : 'Timo'}
      onPress={onStart}
      style={({ pressed }) => [
        styles.start,
        yellow && styles.startWithLetter,
        { left: x - 78, top: y - 270 },
        pressed && styles.pressed,
      ]}
    >
      <BobbingTimo mood="cheer" letter={letter} />
      {yellow && (
        <View style={[styles.circle, styles.yellowCircle]}>
          <Text style={[styles.letter, styles.yellowLetter]}>{letter}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  circle: {
    position: 'absolute',
    width: 104,
    height: 104,
    borderWidth: 8,
    borderColor: '#FFFFFF',
    borderRadius: 52,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#D9ECF5',
  },
  letter: { fontFamily: 'Baloo2_700Bold', fontSize: 58, lineHeight: 74, color: '#4A6B80' },
  done: { backgroundColor: '#1F8A6D' },
  doneLetter: { color: '#FFFFFF' },
  start: { position: 'absolute', width: 156 },
  // From the top of Timo to the bottom of the letter, so a tap on either one counts.
  startWithLetter: { height: 336 },
  pressed: { transform: [{ scale: 0.96 }] },
  yellowCircle: {
    left: 12,
    bottom: 0,
    width: 132,
    height: 132,
    borderRadius: 66,
    backgroundColor: '#FFC533',
  },
  yellowLetter: { fontSize: 72, lineHeight: 92, color: '#12304A' },
});
