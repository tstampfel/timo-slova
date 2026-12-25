import { Canvas, Group, type SkSize } from '@shopify/react-native-skia';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import {
  useDerivedValue,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
} from 'react-native-reanimated';

import { Confetti } from '../confetti/Confetti';
import type { ConfettiSize } from '../engine/confetti';
import { Timo } from '../timo/Timo';
import type { Glyph, Point } from '../types';
import { ARROW, HOUSE, Icon } from '../ui/Icon';
import { pictures } from './pictures';
import { Backdrop, pictureFit, RewardPicture, SPILL } from './RewardDrawings';

// Sizes and colours from docs/design/Nagrada.dc.html, on its 1280 x 800 screen.

const MIDDLE = { x: 840, y: 330 }; // of the picture

type Props = {
  glyph: Glyph; // with at least one word
  ink: Point[][]; // the letter as the child wrote it
  confetti: ConfettiSize | null;
  says?: string; // what Timo is saying
  onAgain?: () => void; // says the word again; missing while Timo speaks
  // Missing until Timo has said the word. The button is where the lesson has its speaker, so
  // another tap on the speaker would skip the reward.
  onNext?: () => void;
  onLeave: () => void;
};

/** The finished letter turns into a picture of its first word. */
export function RewardScreen({ glyph, ink, confetti, says, onAgain, onNext, onLeave }: Props) {
  const picture = pictures[glyph.id];
  const word = glyph.words[0];
  const window = useWindowDimensions();
  const stretch = [{ scaleX: window.width / 1280 }, { scaleY: window.height / 800 }];

  const still = useReducedMotion();
  const ms = useSharedValue(0);
  // Added up, because every render starts the callback's own timeSinceFirstFrame again.
  useFrameCallback(({ timeSincePreviousFrame }) => {
    ms.set(ms.get() + (timeSincePreviousFrame ?? 0));
  }, !still);

  const again = () => {
    onAgain?.();
    ms.set(0);
  };

  // The screen may still be seen for a moment while it closes, but without confetti.
  const [leaving, setLeaving] = useState(false);
  const go = (away: () => void) => () => {
    setLeaving(true);
    away();
  };

  const size = useSharedValue<SkSize>({ width: 0, height: 0 });
  const fit = useDerivedValue(() => pictureFit(size.get()));

  return (
    <View style={styles.screen}>
      <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
        <Group transform={stretch}>
          <Backdrop />
        </Group>
      </Canvas>
      {confetti && !leaving && <Confetti size={confetti} around={MIDDLE} />}

      <View style={styles.bubble}>
        <Text style={styles.bubbleText}>{says}</Text>
      </View>
      <View style={styles.timo}>
        <Timo mood="cheer" letter={glyph.id} />
      </View>

      <View style={styles.main}>
        {picture && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Poslušaj riječ"
            disabled={!onAgain}
            onPress={again}
            style={styles.picture}
          >
            <Canvas style={styles.pictureCanvas} onSize={size} pointerEvents="none">
              <Group transform={fit}>
                <RewardPicture picture={picture} ink={ink} ms={ms} still={still} />
              </Group>
            </Canvas>
          </Pressable>
        )}
        {/* Without a picture the word is what the child taps. */}
        <Pressable
          accessibilityRole={picture ? undefined : 'button'}
          accessibilityLabel={word}
          disabled={!!picture || !onAgain}
          onPress={again}
          style={styles.word}
        >
          <View style={styles.tile}>
            <Text style={[styles.wordText, styles.tileText]}>{word.slice(0, glyph.id.length)}</Text>
          </View>
          <Text style={styles.wordText}>{word.slice(glyph.id.length)}</Text>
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
      {onNext && (
        <Pressable accessibilityRole="button" onPress={go(onNext)} style={styles.next}>
          <Text style={styles.nextText}>Dalje</Text>
          <Icon paths={[ARROW]} size={34} color="#FFFFFF" />
        </Pressable>
      )}
    </View>
  );
}

const text = { fontFamily: 'Baloo2_700Bold', color: '#12304A' } as const;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFD56B' },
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
  bubbleText: { ...text, fontSize: 34, lineHeight: 42, textAlign: 'center' },
  // His raised claws reach past this box, so nothing here may clip.
  timo: { position: 'absolute', left: 72, top: 300, width: 320 },
  main: {
    position: 'absolute',
    left: 480,
    right: 80,
    top: 64,
    bottom: 72, // the navigation bar covers 60 when it is shown
    justifyContent: 'center',
    gap: 12,
  },
  picture: { flex: 1 },
  pictureCanvas: { position: 'absolute', top: -SPILL, bottom: -SPILL, left: -SPILL, right: -SPILL },
  word: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 },
  tile: { paddingHorizontal: 22, borderRadius: 28, backgroundColor: '#12304A' },
  wordText: { ...text, fontSize: 104, lineHeight: 124 },
  tileText: { color: '#FFFFFF' },
  next: {
    position: 'absolute',
    right: 32,
    top: 28,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    height: 80,
    paddingHorizontal: 34,
    borderRadius: 40,
    backgroundColor: '#12304A',
  },
  nextText: { ...text, fontSize: 34, lineHeight: 44, color: '#FFFFFF' },
});
