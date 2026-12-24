import { Canvas, Group, type SkSize } from '@shopify/react-native-skia';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import {
  useDerivedValue,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Timo } from '../timo/Timo';
import type { Glyph, Point } from '../types';
import { ARROW, HOUSE, Icon } from '../ui/Icon';
import { pictures, PICTURE } from './pictures';
import { Backdrop, RewardPicture, Sparks } from './RewardDrawings';

// Sizes and colours from docs/design/Nagrada.dc.html, on its 1280 x 800 screen.

const MIDDLE = { x: 840, y: 330 }; // of the picture

type Props = {
  glyph: Glyph; // with at least one word
  ink: Point[][]; // the letter as the child wrote it
  says?: string; // what Timo is saying
  onNext: () => void;
  onLeave: () => void;
};

/** The finished letter turns into a picture of its first word. */
export function RewardScreen({ glyph, ink, says, onNext, onLeave }: Props) {
  const picture = pictures[glyph.id];
  const word = glyph.words[0];
  const window = useWindowDimensions();
  const stretch = [{ scaleX: window.width / 1280 }, { scaleY: window.height / 800 }];
  // The navigation bar lies over the bottom of the window.
  const bottom = useSafeAreaInsets().bottom + 12;

  const still = useReducedMotion();
  const ms = useSharedValue(0);
  useFrameCallback(({ timeSinceFirstFrame }) => ms.set(timeSinceFirstFrame), !still);

  const size = useSharedValue<SkSize>({ width: 0, height: 0 });
  const fit = useDerivedValue(() => {
    const { width, height } = size.get();
    const scale = Math.min(width / PICTURE.width, height / PICTURE.height);
    return [
      { translateX: (width - PICTURE.width * scale) / 2 },
      { translateY: (height - PICTURE.height * scale) / 2 },
      { scale },
    ];
  });

  return (
    <View style={styles.screen}>
      <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
        <Group transform={stretch}>
          <Backdrop />
        </Group>
      </Canvas>

      <View style={styles.bubble}>
        <Text style={styles.bubbleText}>{says}</Text>
      </View>
      <View style={styles.timo}>
        <Timo mood="cheer" letter={glyph.id} />
      </View>

      <View style={[styles.main, { bottom }]}>
        {picture && (
          <Canvas style={styles.picture} onSize={size}>
            <Group transform={fit}>
              <RewardPicture picture={picture} ink={ink} ms={ms} still={still} />
            </Group>
          </Canvas>
        )}
        <View accessible accessibilityLabel={word} style={styles.word}>
          <View style={styles.tile}>
            <Text style={[styles.wordText, styles.tileText]}>{word.slice(0, glyph.id.length)}</Text>
          </View>
          <Text style={styles.wordText}>{word.slice(glyph.id.length)}</Text>
        </View>
      </View>

      <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
        <Group transform={stretch}>
          <Sparks from={MIDDLE} ms={ms} still={still} />
        </Group>
      </Canvas>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Natrag"
        onPress={onLeave}
        style={styles.home}
      >
        <Icon paths={[HOUSE]} size={38} color="#12304A" />
      </Pressable>
      <Pressable accessibilityRole="button" onPress={onNext} style={styles.next}>
        <Text style={styles.nextText}>Dalje</Text>
        <Icon paths={[ARROW]} size={34} color="#FFFFFF" />
      </Pressable>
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
    justifyContent: 'center',
    gap: 12,
  },
  picture: { flex: 1 },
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
