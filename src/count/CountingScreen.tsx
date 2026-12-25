import { Canvas, Group, Path } from '@shopify/react-native-skia';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Confetti } from '../confetti/Confetti';
import type { ConfettiSize } from '../engine/confetti';
import { countedAll, pegCount, placeCog } from '../engine/counting';
import { finishNumber } from '../storage/currentProgress';
import { Timo } from '../timo/Timo';
import { NextButton } from '../ui/NextButton';
import { useJustOpened } from '../ui/useJustOpened';
import { sayAll, stop } from '../voice';
import { afterSpeech } from '../voice/afterSpeech';
import { useAway } from '../voice/useAway';
import { NumberCard } from './NumberCard';
import { Pegboard } from './Pegboard';
import { bubbleText, countLines, sideText, titleText } from './texts';

// Sizes and colours from docs/design/Brojevi.dc.html, on its 1280 x 800 screen.
// The tablet's navigation bar covers the bottom 60, so everything that matters ends above 740.

const MIDDLE = { x: 836, y: 300 }; // of the card and the words
// In the gaps around the card, the words, the board, Timo and his bubble, for one and two rows.
const STARS = [
  { x: 416, y: 90 },
  { x: 416, y: 300 },
  { x: 900, y: 46 },
  { x: 1100, y: 46 },
  { x: 1256, y: 200 },
  { x: 1256, y: 400 },
  { x: 640, y: 708 },
  { x: 1000, y: 708 },
];

type Props = {
  value: number;
  confetti: ConfettiSize | null; // for when all cogs are on the board
  onNext: () => void;
  onHome: () => void;
};

/** `value` is 0-10. Mount it anew (with a key) for another number. */
export function CountingScreen({ value, confetti, onNext, onHome }: Props) {
  const [cogs, setCogs] = useState<number[]>([]);
  const placed = cogs.length;
  const counted = countedAll(cogs, value);
  const twoRows = pegCount(value) > 5;
  const justOpened = useJustOpened(); // the lesson has its "Dalje" where the last peg is
  const place = useCallback(
    (peg: number) => {
      if (!justOpened()) setCogs((now) => placeCog(now, peg, value));
    },
    [value, justOpened],
  );

  const [heard, setHeard] = useState<number>(); // the last `placed` whose lines are over
  const away = useAway();
  useEffect(() => {
    if (away) return; // said again from the start when the child comes back
    const cancel = afterSpeech(sayAll(countLines(value, placed)), () => setHeard(placed));
    return () => {
      cancel();
      stop();
      setHeard(undefined); // lines that are said again must be over again
    };
  }, [value, placed, away]);

  useEffect(() => {
    if (counted) finishNumber(value);
  }, [counted, value]);

  const goesOn = counted && heard === placed;

  // The screen may still be seen for a moment while it closes, but without confetti.
  const [leaving, setLeaving] = useState(false);
  const go = (away: () => void) => () => {
    setLeaving(true);
    away();
  };

  return (
    <View style={styles.screen}>
      <View style={styles.floor} />
      {counted && confetti && (
        <Confetti size={confetti} around={MIDDLE} stars={STARS} hidden={leaving} />
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Natrag na brojeve"
        onPress={go(onHome)}
        style={styles.home}
      >
        <Canvas style={styles.homeIcon} pointerEvents="none">
          <Group transform={[{ scale: 38 / 24 }]}>
            <Path
              path="M4 11 12 4l8 7v9h-5v-6H9v6H4z"
              color="#12304A"
              style="stroke"
              strokeWidth={2.6}
              strokeCap="round"
              strokeJoin="round"
            />
          </Group>
        </Canvas>
      </Pressable>
      <View style={styles.bubble}>
        {/* Counting past five fills the bubble with words. */}
        <Text style={[styles.bubbleText, twoRows && styles.smallBubbleText]}>
          {bubbleText(value, placed)}
        </Text>
      </View>
      <View style={styles.timo}>
        <Timo mood={counted ? 'cheer' : 'show'} letter={String(value)} />
      </View>
      <View style={styles.main}>
        <View style={styles.top}>
          <NumberCard value={value} height={twoRows ? 340 : 420} />
          <View style={styles.words}>
            <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit>
              {titleText(value)}
            </Text>
            {/* 0 has no task to take away, so its text stays. */}
            {(value === 0 || !goesOn) && <Text style={styles.sideText}>{sideText(value)}</Text>}
            {goesOn && <NextButton onPress={go(onNext)} style={styles.next} />}
          </View>
        </View>
        <Pegboard value={value} height={twoRows ? 244 : 164} cogs={cogs} onTap={place} />
      </View>
    </View>
  );
}

const text = { fontFamily: 'Baloo2_700Bold', color: '#12304A' };

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F3DDB3' },
  floor: {
    position: 'absolute',
    top: 700,
    bottom: 0,
    left: 0,
    right: 0,
    borderTopWidth: 14,
    borderColor: '#8F6637',
    backgroundColor: '#B98A55',
  },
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
  homeIcon: { width: 38, height: 38 },
  bubble: {
    position: 'absolute',
    left: 48,
    top: 148,
    width: 344,
    paddingVertical: 20,
    paddingHorizontal: 24,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
  },
  bubbleText: { ...text, fontSize: 32, lineHeight: 38, textAlign: 'center' },
  smallBubbleText: { fontSize: 26, lineHeight: 31 },
  // His raised claws reach past this box, so nothing here may clip.
  timo: { position: 'absolute', left: 64, top: 330, width: 312 },
  main: { position: 'absolute', left: 440, top: 56, gap: 36 },
  top: { flexDirection: 'row', gap: 40 },
  words: { width: 412, justifyContent: 'center', gap: 18 },
  title: { ...text, fontSize: 116, lineHeight: 124 },
  next: { alignSelf: 'flex-start' },
  sideText: { ...text, fontSize: 34, lineHeight: 43 },
});
