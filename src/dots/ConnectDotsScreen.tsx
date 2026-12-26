import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { nextPicture, NO_WAY, pickDots, type Way } from '../engine/dots';
import { finishDots } from '../storage/currentProgress';
import { Timo } from '../timo/Timo';
import { AgainButton } from '../ui/AgainButton';
import { BubbleText } from '../ui/BubbleText';
import { Hills } from '../ui/Hills';
import { HOUSE, Icon } from '../ui/Icon';
import { NextButton } from '../ui/NextButton';
import { SETTLE_MS } from '../ui/useJustOpened';
import { sayAll, stop } from '../voice';
import { afterSpeech } from '../voice/afterSpeech';
import { useAway } from '../voice/useAway';
import { Dot } from './Dot';
import { DotsCanvas } from './DotsCanvas';
import { FinishedPicture } from './FinishedPicture';
import { ALL_PICTURES, pictureIds } from './pictures';
import { dotsBubble, dotsLines } from './texts';

// Sizes and colours from docs/design/SpojiTocke.dc.html, on its 1280 x 800 screen.

const HELP_AFTER = 3; // lines in vain

type Props = {
  first: string; // the ID of the first picture
  count: number; // how many dots a picture may have
  onLeave: () => void;
};

/** The game "Spoji točke": one picture, then again with the next one or back to the page "Igre". */
export function ConnectDotsScreen({ first, count, onLeave }: Props) {
  const [game, setGame] = useState({ id: first, ...NO_WAY });
  const { id, reached, lines } = game;
  const picture = ALL_PICTURES.find((one) => one.id === id)!;
  const dots = useMemo(() => pickDots(picture.points, count), [picture, count]);
  const done = reached === dots.length;
  const [pulses, setPulses] = useState(0); // of the next dot
  const [inVain, setInVain] = useState(0); // lines in a row that reached nothing
  const away = useAway();

  const onReach = useCallback((way: Way) => {
    setPulses(0);
    setInVain(0);
    setGame((now) => ({ ...now, ...way }));
  }, []);
  const onLost = useCallback((lineInVain: boolean) => {
    setPulses((count) => count + 1);
    if (lineInVain) setInVain((count) => count + 1);
  }, []);
  // A double tap must not leave out a picture.
  const again = () => {
    setPulses(0);
    setInVain(0);
    setGame((now) => (now === game ? { id: nextPicture(pictureIds(count), id), ...NO_WAY } : now));
  };

  // Stays the same after more lines in vain, so he helps once and not again before the next dot.
  const help = inVain >= HELP_AFTER;
  const at = useMemo(
    () => ({ picture: id, dots: dots.length, reached, help }),
    [id, dots, reached, help],
  );
  // What was said to its end is not said again after the background.
  const [heard, setHeard] = useState<typeof at>();
  const allSaid = heard === at;
  useEffect(() => {
    if (away || allSaid) return;
    const cancel = afterSpeech(sayAll(dotsLines(at)), () => setHeard(at));
    return () => {
      cancel();
      stop();
    };
  }, [at, away, allSaid]);

  useEffect(() => {
    if (done) finishDots(id);
  }, [done, id]);

  // The second tap of a double tap on the button before lands here. A touch that begins while no
  // ink is taken never becomes a line, so this is a state and not useJustOpened.
  const [settled, setSettled] = useState<string>(); // its picture has been there for a moment
  useEffect(() => {
    const moment = setTimeout(() => setSettled(id), SETTLE_MS);
    return () => clearTimeout(moment);
  }, [id]);

  const look = (i: number) => (i < reached ? 'reached' : i === reached ? 'next' : 'later');
  return (
    <View style={styles.screen}>
      <Hills />
      <View style={styles.paper} />
      <Text accessibilityRole="header" style={styles.title}>
        Spoji točke
      </Text>
      <View style={styles.bubble}>
        <BubbleText style={styles.bubbleText} text={dotsBubble(at)} />
      </View>
      <View style={styles.timo}>
        <Timo mood={done ? 'cheer' : 'show'} letter="T" />
      </View>

      <DotsCanvas
        dots={dots}
        reached={reached}
        takesInk={settled === id && !done && !away}
        onReach={onReach}
        onLost={onLost}
        finished={
          done ? <FinishedPicture picture={picture} dots={dots} lines={lines} /> : undefined
        }
      />
      {!done && (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          {dots.map((dot, i) => (
            <Dot
              key={`${id} ${i}`}
              number={i + 1}
              at={dot}
              look={look(i)}
              pulses={i === reached ? pulses : 0}
            />
          ))}
        </View>
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Natrag na igre"
        onPress={onLeave}
        style={styles.home}
      >
        <Icon paths={[HOUSE]} size={38} color="#12304A" />
      </Pressable>
      {done && allSaid && (
        <View style={styles.after}>
          <AgainButton onPress={again} />
          <NextButton onPress={onLeave} />
        </View>
      )}
    </View>
  );
}

const text = { fontFamily: 'Baloo2_700Bold', color: '#12304A' };

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#BFE4F2' },
  paper: {
    position: 'absolute',
    left: 430,
    top: 130,
    width: 560,
    height: 580,
    borderRadius: 36,
    backgroundColor: '#FFFFFF',
  },
  title: { ...text, position: 'absolute', left: 132, top: 26, fontSize: 52, lineHeight: 66 },
  bubble: {
    position: 'absolute',
    left: 56,
    top: 200,
    width: 340,
    paddingVertical: 16,
    paddingHorizontal: 22,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
  },
  bubbleText: { ...text, fontSize: 34, lineHeight: 40, textAlign: 'center' },
  // His raised claws reach past this box, so nothing here may clip.
  timo: { position: 'absolute', left: 96, top: 340, width: 260 },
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
  // Beside the paper, one above the other.
  after: { position: 'absolute', right: 24, bottom: 100, alignItems: 'center', gap: 20 },
});
