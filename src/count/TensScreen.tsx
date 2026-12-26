import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { voiceLines } from '../../content/voice-lines';
import { allTapped, restOf, tapCog } from '../engine/tens';
import { Timo } from '../timo/Timo';
import { Hills } from '../ui/Hills';
import { HOUSE, Icon } from '../ui/Icon';
import { NextButton } from '../ui/NextButton';
import { useJustOpened } from '../ui/useJustOpened';
import { sayAll, stop } from '../voice';
import { afterSpeech } from '../voice/afterSpeech';
import { useAway } from '../voice/useAway';
import { NumberCard } from './NumberCard';
import { TensBoxes } from './TensBoxes';
import { BOXES, TENS, TENS_CARD } from './tensLayout';
import { tensBubble, tensLines, tensReminder } from './texts';

// Sizes and colours from docs/design/Broj13.dc.html, on its 1280 x 800 screen.

const REMIND_MS = 8000; // without a tap, after Timo has finished talking

type Props = {
  value: number; // 11-20
  onNext: () => void; // to the writing
  onHome: () => void;
};

/** Counts 11 to 20 from a full box of ten, before they are written. Mount it anew for another number. */
export function TensScreen({ value, onNext, onHome }: Props) {
  const [cogs, setCogs] = useState<number[]>([]);
  const tapped = cogs.length;
  const counted = allTapped(cogs, value);
  const justOpened = useJustOpened(); // the map has its numbers there
  const tap = useCallback(
    (cog: number) => {
      if (!justOpened()) setCogs((now) => tapCog(now, cog, value));
    },
    [value, justOpened],
  );

  const [remindedAt, setRemindedAt] = useState<number>(); // how many were tapped then
  const reminds = remindedAt === tapped;
  const step = `${tapped} ${reminds}`;
  const [heard, setHeard] = useState<string>(); // the last step whose lines are over
  const away = useAway();
  useEffect(() => {
    if (away) return; // said again from the start when the child comes back
    const lines = reminds ? [tensReminder(value)] : tensLines(value, tapped);
    const cancel = afterSpeech(sayAll(lines), () => setHeard(step));
    return () => {
      cancel();
      stop();
      setHeard(undefined); // lines that are said again must be over again
    };
  }, [value, tapped, reminds, step, away]);
  const allSaid = heard === step;

  const waits = allSaid && !counted && !away && remindedAt === undefined; // only once
  useEffect(() => {
    if (!waits) return;
    const quiet = setTimeout(() => setRemindedAt(tapped), REMIND_MS);
    return () => clearTimeout(quiet);
  }, [waits, tapped]);

  return (
    <View style={styles.screen}>
      <Hills />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Natrag na brojeve"
        onPress={onHome}
        style={styles.home}
      >
        <Icon paths={[HOUSE]} size={38} color="#12304A" />
      </Pressable>
      <Text accessibilityRole="header" style={styles.title}>
        {`Broj ${value}`}
      </Text>
      <View style={styles.bubble}>
        <Text style={styles.bubbleText}>
          {reminds ? voiceLines[tensReminder(value)].text : tensBubble(value, tapped)}
        </Text>
      </View>
      <View style={styles.timo}>
        <Timo mood={counted ? 'cheer' : 'show'} letter={String(value)} />
      </View>

      <View style={styles.boxes}>
        <TensBoxes value={value} tapped={cogs} onTap={tap} />
      </View>
      <Text style={[styles.plus, PLUS_PLACE]}>+</Text>
      <Text style={[styles.count, below(BOXES.ten)]}>10</Text>
      <Text style={[styles.count, below(BOXES.rest)]}>{restOf(value)}</Text>
      <View style={styles.card}>
        <NumberCard value={value} width={TENS_CARD.width} height={TENS_CARD.height} />
      </View>
      {counted && allSaid && <NextButton onPress={onNext} style={styles.next} />}
    </View>
  );
}

const PLUS_PLACE = {
  left: TENS.left + BOXES.ten.width,
  width: BOXES.rest.x - BOXES.ten.width,
};
const below = ({ x, width }: { x: number; width: number }) => ({ left: TENS.left + x, width });

const text = { fontFamily: 'Baloo2_700Bold', color: '#12304A' };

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
  title: { ...text, position: 'absolute', left: 132, top: 26, fontSize: 52, lineHeight: 66 },
  bubble: {
    position: 'absolute',
    left: 40,
    top: 160,
    width: 330,
    paddingVertical: 16,
    paddingHorizontal: 22,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
  },
  bubbleText: { ...text, fontSize: 32, lineHeight: 38, textAlign: 'center' },
  // His raised claws reach past this box, so nothing here may clip.
  timo: { position: 'absolute', left: 84, top: 376, width: 260 },
  boxes: { position: 'absolute', left: TENS.left, top: TENS.top },
  plus: {
    ...text,
    position: 'absolute',
    top: TENS.top + TENS.height / 2 - 50,
    fontSize: 80,
    lineHeight: 100,
    textAlign: 'center',
  },
  count: {
    ...text,
    position: 'absolute',
    top: TENS.top + TENS.height + 6,
    fontSize: 40,
    lineHeight: 52,
    textAlign: 'center',
  },
  card: { position: 'absolute', left: TENS_CARD.left, top: TENS_CARD.top },
  next: { position: 'absolute', left: 1016, bottom: 100 },
});
