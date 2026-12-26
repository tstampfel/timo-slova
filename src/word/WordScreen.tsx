import { Canvas, Path } from '@shopify/react-native-skia';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';

import { voiceLines } from '../../content/voice-lines';
import { LessonCanvas } from '../canvas/LessonCanvas';
import { bubbleLine } from '../lesson/bubble';
import { Hills, WatchingTimo } from '../lesson/LessonScreen';
import { placeOfHelp } from '../lesson/scene';
import type { Point, Word } from '../types';
import { HOUSE, Icon } from '../ui/Icon';
import { ListenButton } from '../ui/ListenButton';
import { LetterCard } from './LetterCard';
import { useWord } from './useWord';
import { WordDone } from './WordDone';
import { WordScene } from './WordScene';

// The places of the lesson screen: see src/lesson/LessonScreen.tsx. The letters of the word are
// where the lesson has its steps. The scene is above the bubble, so the bubble and Timo are smaller.

type Props = {
  word: Word;
  greeted?: boolean; // the first line has been said on the screen before
  onLeave: () => void;
  onNext?: () => void; // "Dalje" at the end; without it onLeave
};

/** The child writes a word, letter by letter, and its scene comes alive. */
export function WordScreen({ word, greeted, onLeave, onNext }: Props) {
  const [ink, setInk] = useState<Point[][][]>();
  if (ink) return <WordDone word={word} ink={ink} onLeave={onLeave} onNext={onNext} />;
  return <WordWriting word={word} greeted={greeted} onWritten={setInk} onLeave={onLeave} />;
}

type WritingProps = Omit<Props, 'onNext'> & { onWritten: (ink: Point[][][]) => void };

function WordWriting({ word, greeted, onWritten, onLeave }: WritingProps) {
  const { state, dispatch, onShown, onListen, line, takesInk } = useWord(word, onWritten, greeted);
  const { glyphs, written } = state;
  const { glyph, busy, shown, lines, mood } = state.scene;
  const drawing = useSharedValue(false);
  const penAt = useSharedValue<Point | null>(null);

  return (
    <View style={styles.screen}>
      <Hills />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Natrag"
        onPress={onLeave}
        style={styles.home}
      >
        <Icon paths={[HOUSE]} size={38} color="#12304A" />
      </Pressable>
      <View accessible accessibilityLabel={word.glyphs.join('')} style={styles.letters}>
        {glyphs.map((one, i) => (
          <LetterCard
            key={i}
            glyph={one}
            ink={written[i]}
            look="white"
            size={76}
            framed={i === written.length}
            popped={i < written.length}
          />
        ))}
      </View>
      <View style={styles.listen}>
        <ListenButton onPress={onListen} />
      </View>
      <View style={styles.scene}>
        <WordScene word={word.id} finished={false} />
      </View>
      <View style={styles.bubble}>
        <Text style={styles.bubbleText}>
          {voiceLines[bubbleLine(line ?? state.start, state.scene, state.start)]?.text}
        </Text>
        <Canvas style={styles.bubbleTail}>
          <Path path="M0 0H36L16 23Z" color="#FFFFFF" />
        </Canvas>
      </View>
      <View style={styles.timo}>
        <WatchingTimo mood={mood} letter={glyph.id} drawing={drawing} lookAt={penAt} />
      </View>
      {/* One canvas for the whole word: it remembers when the pen was last used. */}
      <LessonCanvas
        glyph={glyph}
        lesson={shown}
        place={placeOfHelp(state.scene)}
        lines={lines}
        onLine={(drawn, card) => dispatch({ type: 'line', line: drawn, card })}
        takesInk={takesInk}
        showStroke={busy === 'replay' || busy === 'together'}
        onShown={onShown}
        drawing={drawing}
        penAt={penAt}
        style={styles.card}
      />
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
  letters: {
    position: 'absolute',
    left: 440,
    right: 32,
    top: 20,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 22,
  },
  scene: {
    position: 'absolute',
    left: 60,
    top: 108,
    width: 320,
    borderRadius: 32,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  listen: { position: 'absolute', right: 32, top: 24 },
  bubble: {
    position: 'absolute',
    left: 32,
    top: 303,
    width: 376,
    height: 92, // two lines, the most that a line of the writing screen needs
    justifyContent: 'center',
    paddingHorizontal: 22,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
  },
  bubbleText: {
    fontFamily: 'Baloo2_700Bold',
    fontSize: 28,
    lineHeight: 34,
    color: '#12304A',
    textAlign: 'center',
  },
  bubbleTail: { position: 'absolute', left: 170, bottom: -22, width: 36, height: 23 },
  // His raised claws reach past this box, so nothing here may clip.
  timo: { position: 'absolute', left: 97, top: 418, width: 246 },
  card: {
    position: 'absolute',
    left: 440,
    right: 32,
    top: 108,
    bottom: 72, // the navigation bar covers 60 when it is shown
    borderRadius: 44,
    backgroundColor: '#FFFFFF',
  },
});
