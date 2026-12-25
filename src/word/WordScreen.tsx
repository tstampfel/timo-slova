import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';

import { LessonCanvas } from '../canvas/LessonCanvas';
import { Hills, WatchingTimo } from '../lesson/LessonScreen';
import type { Point, Word } from '../types';
import { HOUSE, Icon } from '../ui/Icon';
import { LetterCard } from './LetterCard';
import { useWord } from './useWord';
import { WordDone } from './WordDone';
import { WordScene } from './WordScene';

// The places of the lesson screen: see src/lesson/LessonScreen.tsx. The scene is where the lesson
// has its speech bubble, and the letters of the word are where it has its steps.

type Props = { word: Word; onLeave: () => void };

/** The child writes a word, letter by letter, and its scene comes alive. */
export function WordScreen({ word, onLeave }: Props) {
  const [ink, setInk] = useState<Point[][][]>();
  if (ink) return <WordDone word={word} ink={ink} onLeave={onLeave} />;
  return <WordWriting word={word} onWritten={setInk} onLeave={onLeave} />;
}

type WritingProps = Props & { onWritten: (ink: Point[][][]) => void };

function WordWriting({ word, onWritten, onLeave }: WritingProps) {
  const { state, dispatch, onShown, takesInk } = useWord(word, onWritten);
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
      <View accessible accessibilityLabel={word.id} style={styles.letters}>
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
      <View style={styles.scene}>
        <WordScene word={word.id} finished={false} />
      </View>
      <View style={styles.timo}>
        <WatchingTimo mood={mood} letter={glyph.id} drawing={drawing} lookAt={penAt} />
      </View>
      {/* One canvas for the whole word: it remembers when the pen was last used. */}
      <LessonCanvas
        glyph={glyph}
        lesson={shown}
        inWord
        lines={lines}
        onLine={(line) => dispatch({ type: 'line', line })}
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
    left: 32,
    top: 112,
    width: 376,
    borderRadius: 32,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  // His raised claws reach past this box, so nothing here may clip.
  timo: { position: 'absolute', left: 64, top: 336, width: 312 },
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
