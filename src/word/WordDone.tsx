import { Canvas, Group } from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { letters } from '../../content/letters';
import { voiceLines } from '../../content/voice-lines';
import { Hills } from '../lesson/LessonScreen';
import { Sparks } from '../reward/RewardDrawings';
import { Timo } from '../timo/Timo';
import type { Point, Word } from '../types';
import { HOUSE, Icon } from '../ui/Icon';
import { NextButton } from '../ui/NextButton';
import { LetterCard } from './LetterCard';
import { useClock } from './useClock';
import { useSounding } from './useSounding';
import { WordScene } from './WordScene';

// Laid out like the reward of a letter, but on the land of the lesson: the yellow cards would be
// lost on the yellow of the reward.

type Props = {
  word: Word;
  ink: Point[][][]; // every letter as the child wrote it
  onLeave: () => void;
};

/** The written word is sounded out, and then its scene comes alive. */
export function WordDone({ word, ink, onLeave }: Props) {
  const glyphs = useMemo(
    () => word.glyphs.map((id) => letters.find((letter) => letter.id === id)!),
    [word],
  );
  const sounds = useMemo(() => glyphs.map(({ sound }) => sound), [glyphs]);
  const { lit, alive, over } = useSounding(sounds, word.sound);
  const whole = alive || lit.length === glyphs.length;

  return (
    <View style={styles.screen}>
      <Hills />
      {alive && <SparkBurst />}
      {whole && (
        <View style={styles.bubble}>
          <Text style={styles.bubbleText}>
            {voiceLines[word.sound].text}
            {alive && ` ${voiceLines.bravo.text}`}
          </Text>
        </View>
      )}
      <View style={styles.timo}>
        <Timo mood={whole ? 'cheer' : 'show'} letter={word.glyphs[0]} />
      </View>
      <View style={styles.main}>
        <View style={styles.scene}>
          <WordScene word={word.id} finished={alive} />
        </View>
        <View accessible accessibilityLabel={word.id} style={styles.word}>
          {glyphs.map((glyph, i) => (
            <LetterCard
              key={i}
              glyph={glyph}
              ink={ink[i]}
              look={lit.includes(i) ? 'yellow' : 'green'}
              size={128}
              popped={lit.includes(i)}
            />
          ))}
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Natrag"
        onPress={onLeave}
        style={styles.home}
      >
        <Icon paths={[HOUSE]} size={38} color="#12304A" />
      </Pressable>
      {over && <NextButton onPress={onLeave} style={styles.next} />}
    </View>
  );
}

/** From the middle of the scene. */
function SparkBurst() {
  const { width, height } = useWindowDimensions();
  const clock = useClock(true);
  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Group transform={[{ scaleX: width / 1280 }, { scaleY: height / 800 }]}>
        <Sparks from={{ x: 840, y: 326 }} {...clock} />
      </Group>
    </Canvas>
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
  word: { flexDirection: 'row', justifyContent: 'center', gap: 36, marginTop: 30 },
  next: { position: 'absolute', right: 32, top: 24 },
});
