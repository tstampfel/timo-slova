import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { letters } from '../../content/letters';
import { voiceLines } from '../../content/voice-lines';
import { Confetti } from '../confetti/Confetti';
import { Hills } from '../lesson/LessonScreen';
import { Timo } from '../timo/Timo';
import type { Point, Word } from '../types';
import { AgainButton } from '../ui/AgainButton';
import { HOUSE, Icon } from '../ui/Icon';
import { NextButton } from '../ui/NextButton';
import { useLeaving } from '../ui/useLeaving';
import { LetterCard } from './LetterCard';
import { useSounding } from './useSounding';
import { WordScene } from './WordScene';

// Laid out like the reward of a letter, but on the land of the lesson: the yellow cards would be
// lost on the yellow of the reward.

const MIDDLE = { x: 840, y: 326 }; // of the scene
// Beside the scene, which goes 360 to each side.
const STARS = [
  { x: 456, y: 141 },
  { x: 1224, y: 141 },
  { x: 444, y: 271 },
  { x: 1236, y: 271 },
  { x: 456, y: 401 },
  { x: 1224, y: 401 },
  { x: 444, y: 531 },
  { x: 1236, y: 531 },
];

const GAP = 36; // between the cards

type Props = {
  word: Word;
  ink: Point[][][]; // every letter as the child wrote it
  onLeave: () => void;
  onNext?: () => void; // "Dalje"; without it onLeave
  // In "Složi riječ": the scene has its colour from the start, and the bubble never shows the word.
  inGame?: boolean;
  onNewGame?: () => void; // after the last word of a game: the round arrow instead of "Dalje"
};

/** The written word is sounded out, and then its scene comes alive. */
export function WordDone({
  word,
  ink,
  onLeave,
  onNext = onLeave,
  inGame = false,
  onNewGame,
}: Props) {
  const glyphs = useMemo(
    () => word.glyphs.map((id) => letters.find((letter) => letter.id === id)!),
    [word],
  );
  // A long word has smaller cards, so it stays under the scene.
  const cardSize = Math.min(128, (720 - GAP * (glyphs.length - 1)) / glyphs.length);
  const sounds = useMemo(() => glyphs.map(({ sound }) => sound), [glyphs]);
  const { lit, alive, over, onAgain } = useSounding(sounds, word.sound);
  const whole = alive || lit.length === glyphs.length;

  const { leaving, go } = useLeaving();

  return (
    <View style={styles.screen}>
      <Hills />
      {alive && <Confetti size="big" around={MIDDLE} stars={STARS} hidden={leaving} />}
      {(inGame ? alive : whole) && (
        <View style={styles.bubble}>
          <Text style={styles.bubbleText}>
            {!inGame && voiceLines[word.sound].text}
            {alive && ` ${voiceLines.bravo.text}`}
          </Text>
        </View>
      )}
      <View style={styles.timo}>
        <Timo mood={whole ? 'cheer' : 'show'} letter={word.glyphs[0]} />
      </View>
      <View style={styles.main}>
        <View style={styles.scene}>
          <WordScene word={word.id} finished={alive || inGame} still={!alive} />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={word.glyphs.join('')}
          disabled={!onAgain}
          onPress={onAgain}
          style={styles.word}
        >
          {glyphs.map((glyph, i) => (
            <LetterCard
              key={i}
              glyph={glyph}
              ink={ink[i]}
              look={lit.includes(i) ? 'yellow' : 'green'}
              size={cardSize}
              popped={lit.includes(i)}
            />
          ))}
        </Pressable>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Natrag"
        onPress={go(onLeave)}
        style={styles.home}
      >
        <Icon paths={[HOUSE]} size={38} color="#12304A" />
      </Pressable>
      {over && !onNewGame && <NextButton onPress={go(onNext)} style={styles.next} />}
      {over && onNewGame && (
        <View style={styles.again}>
          <AgainButton onPress={go(onNewGame)} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#BFE4F2' },
  home: {
    position: 'absolute',
    left: 32,
    top: 24,
    width: 72,
    height: 72,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  bubble: {
    position: 'absolute',
    left: 64,
    top: 152,
    width: 336,
    paddingVertical: 18,
    paddingHorizontal: 24,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
  },
  bubbleText: {
    fontFamily: 'Baloo2_700Bold',
    fontSize: 34,
    lineHeight: 42,
    color: '#12304A',
    textAlign: 'center',
  },
  // His raised claws reach past this box, so nothing here may clip.
  timo: { position: 'absolute', left: 72, top: 300, width: 320 },
  main: { position: 'absolute', left: 480, right: 80, top: 120 },
  scene: { borderRadius: 44, overflow: 'hidden', backgroundColor: '#FFFFFF' },
  // Room for a card that pops, up to the scene and down to the navigation bar.
  word: { flexDirection: 'row', justifyContent: 'center', gap: GAP, marginTop: 30 },
  next: { position: 'absolute', right: 32, top: 24 },
  again: { position: 'absolute', right: 32, top: 16 }, // above the scene
});
