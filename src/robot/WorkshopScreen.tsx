import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { voiceLines } from '../../content/voice-lines';
import type { World } from '../map/lettersMap';
import { addRobotPart, currentProgress } from '../storage/currentProgress';
import { Timo } from '../timo/Timo';
import { HOUSE, Icon } from '../ui/Icon';
import { NextButton } from '../ui/NextButton';
import { StillCanvas } from '../ui/StillCanvas';
import { useJustOpened } from '../ui/useJustOpened';
import { sayAll, stop } from '../voice';
import { afterSpeech } from '../voice/afterSpeech';
import { useAway } from '../voice/useAway';
import { type PartName, partsOf, waitingLetters } from './parts';
import { FLY_MS, Workshop } from './WorkshopDrawings';

// Sizes and colours from docs/design/Radionica.dc.html, on its 1280 x 800 screen.

const HEAD = { line: 'part-head', name: 'GLAVA' };
const BODY = { line: 'part-body', name: 'TIJELO' };
const TEXTS: Record<PartName, { line: string; name: string }> = {
  legs: { line: 'part-legs', name: 'NOGE' },
  body: BODY,
  arms: { line: 'part-arms', name: 'RUKE' },
  head: HEAD,
  antenna: { line: 'part-antenna', name: 'ANTENA' },
  bodyWithLegs: BODY,
  headWithAntenna: HEAD,
};

type Build = {
  on: string[]; // the letters whose part is on the robot
  waiting: string[]; // the letters whose part still waits, the first one hangs on the rope
  began: boolean; // a part waited when the screen opened; without one the child only looks
};

type Props = {
  world: World;
  awake?: boolean; // the robot
  onRobot?: () => void; // a tap on a complete robot, when no part waited
  onDone: () => void; // after the last waiting part: the only way on from here
  onLeave: () => void; // the house
};

/** The child taps the waiting parts of a world's robot, one after another, and they fly to it. */
export function WorkshopScreen({ world, awake, onRobot, onDone, onLeave }: Props) {
  const { width } = useWindowDimensions();
  const [build, setBuild] = useState<Build>();
  const [flying, setFlying] = useState(false);
  const [allSaid, setAllSaid] = useState(false); // after the last part
  const justOpened = useJustOpened();
  const away = useAway();

  useEffect(() => {
    let left = false;
    currentProgress().then((progress) => {
      const waiting = waitingLetters(world, progress);
      const on = world.letters.filter((one) => progress.robotParts?.includes(one));
      if (!left) setBuild({ on, waiting, began: waiting.length > 0 });
    });
    return () => {
      left = true;
    };
  }, [world]);

  const letter = build?.waiting[0];
  const part = build && letter ? partsOf(world)[build.on.length] : undefined;
  const finished = !!build?.began && !part;

  const line = part ? TEXTS[part].line : finished ? 'bravo' : undefined;
  useEffect(() => {
    if (!line || away) return; // said again when the child comes back
    const said = sayAll([line]);
    const cancel = finished ? afterSpeech(said, () => setAllSaid(true)) : () => {};
    return () => {
      cancel();
      stop();
      setAllSaid(false);
    };
  }, [line, finished, away]);

  function putOn() {
    if (!letter || flying || justOpened()) return;
    addRobotPart(letter); // now, so leaving during the flight loses nothing
    setFlying(true);
  }
  useEffect(() => {
    if (!flying) return;
    const landing = setTimeout(() => {
      setBuild((now) => {
        if (!now) return now;
        const [landed, ...waiting] = now.waiting;
        return { ...now, on: [...now.on, landed], waiting };
      });
      setFlying(false);
    }, FLY_MS);
    return () => clearTimeout(landing);
  }, [flying]);

  return (
    <View style={styles.screen}>
      <StillCanvas style={StyleSheet.absoluteFill} pointerEvents="none">
        {build && (
          <Workshop
            world={world}
            parts={partsOf(world).slice(0, build.on.length)}
            awake={awake}
            next={part}
            flying={flying}
            width={width}
          />
        )}
      </StillCanvas>

      <Text accessibilityRole="header" style={styles.title}>
        {build && (build.began ? 'Novi dio za robota!' : 'Tvoj robot')}
      </Text>
      {line && (
        <View style={styles.bubble}>
          <Text style={styles.bubbleText}>{voiceLines[line].text}</Text>
        </View>
      )}
      <View style={styles.timo}>
        <Timo
          mood={finished ? 'cheer' : part ? 'show' : 'idle'}
          letter={letter ?? world.letters[0]}
        />
      </View>

      <View style={styles.letters}>
        {world.letters.map((one) => (
          <View
            key={one}
            style={[
              styles.letter,
              build?.on.includes(one) && styles.onLetter,
              one === letter && styles.nextLetter,
            ]}
          >
            <Text
              style={[
                styles.letterText,
                one.length > 1 && styles.longLetter,
                build?.on.includes(one) && styles.onLetterText,
              ]}
            >
              {one}
            </Text>
          </View>
        ))}
      </View>

      {onRobot && build && !build.began && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Robot"
          onPress={onRobot}
          style={styles.robot}
        />
      )}
      {part && !flying && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={TEXTS[part].name}
          onPress={putOn}
          style={styles.part}
        >
          <Text style={styles.partName}>{TEXTS[part].name}</Text>
        </Pressable>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Natrag"
        onPress={onLeave}
        style={styles.home}
      >
        <Icon paths={[HOUSE]} size={38} color="#12304A" />
      </Pressable>
      {finished && allSaid && <NextButton onPress={onDone} style={styles.next} />}
    </View>
  );
}

const text = { fontFamily: 'Baloo2_700Bold', color: '#12304A' } as const;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#DCEBF3' },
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
    top: 170,
    width: 320,
    paddingVertical: 16,
    paddingHorizontal: 22,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
  },
  bubbleText: { ...text, fontSize: 34, lineHeight: 42, textAlign: 'center' },
  // His raised claws reach past this box, so nothing here may clip.
  timo: { position: 'absolute', left: 64, top: 300, width: 270 },
  // Ends at 732: the navigation bar covers the screen from 740 down.
  letters: {
    position: 'absolute',
    left: 380,
    top: 668,
    width: 560,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 14,
  },
  letter: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EED9B9',
  },
  onLetter: { backgroundColor: '#1F8A6D' },
  nextLetter: { backgroundColor: '#FFC533' },
  letterText: { ...text, fontSize: 38, lineHeight: 50 },
  longLetter: { fontSize: 30, lineHeight: 40 },
  onLetterText: { color: '#FFFFFF' },
  // The white wall behind the robot.
  robot: { position: 'absolute', left: 380, top: 120, width: 560, height: 530 },
  // The whole part on the rope and its name, also around a small one such as the antenna.
  part: {
    position: 'absolute',
    left: 950,
    top: 170,
    width: 300,
    height: 320,
    justifyContent: 'flex-end',
  },
  partName: { ...text, fontSize: 40, lineHeight: 52, textAlign: 'center' },
  next: { position: 'absolute', right: 32, top: 28 },
});
