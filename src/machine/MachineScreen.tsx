import { Canvas, Group } from '@shopify/react-native-skia';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { pegAt } from '../count/layout';
import { useFingers } from '../count/useFingers';
import {
  emptyMachine,
  goOn,
  isReady,
  MACHINE_COGS,
  placeOnMachine,
  pressStart,
} from '../engine/machine';
import { Drawn } from '../reward/RewardDrawings';
import { finishGame } from '../storage/currentProgress';
import type { Point } from '../types';
import { HOUSE, Icon } from '../ui/Icon';
import { NextButton } from '../ui/NextButton';
import { useJustOpened } from '../ui/useJustOpened';
import { sayAll, stop } from '../voice';
import { afterSpeech } from '../voice/afterSpeech';
import { useAway } from '../voice/useAway';
import { button } from './drawings';
import { AWAY_MS, DOWN_MS, isInRow, isOnPegs, MACHINE, nearestPlace, PEGS, UP_MS } from './layout';
import { Board, Landscape, Launch } from './MachineDrawings';
import { machineBubble, machineLines } from './texts';

// On the 1280 x 800 screen of the design. The tablet's navigation bar covers the bottom 60, so
// everything the child touches ends above 740.

const WORD_MS = 700; // the least time for a word of the countdown, so a missing one is a pause
const FLIGHT_MS = UP_MS + AWAY_MS + DOWN_MS;

const pegUnder = ({ x, y }: Point) => pegAt({ x: x - PEGS.x, y: y - PEGS.y }, MACHINE_COGS, PEGS);

/** Ten cogs start Timo's rocket: see "Timo's machine" in docs/ARCHITECTURE.md. */
export function MachineScreen({ onLeave }: { onLeave: () => void }) {
  const [machine, setMachine] = useState(emptyMachine);
  const { stage } = machine;
  const window = useWindowDimensions();
  const away = useAway();
  const [allSaid, setAllSaid] = useState(false); // after landing

  useEffect(() => {
    if (away) return; // this step starts again when the child comes back
    const said = sayAll(machineLines(machine));
    let here = true;
    let timer: ReturnType<typeof setTimeout>;
    let cancel = () => {};
    const next = () => {
      if (here) setMachine(goOn);
    };
    if (stage === 'countdown') {
      const pause = new Promise<void>((resolve) => (timer = setTimeout(resolve, WORD_MS)));
      Promise.all([said, pause]).then(next);
    } else if (stage === 'flight') {
      timer = setTimeout(next, FLIGHT_MS);
    } else if (stage === 'landed') {
      cancel = afterSpeech(said, () => setAllSaid(true));
    }
    return () => {
      here = false;
      clearTimeout(timer);
      cancel();
      stop();
      setAllSaid(false);
    };
  }, [machine, stage, away]);

  useEffect(() => {
    if (stage === 'landed') finishGame('machine');
  }, [stage]);

  const { gesture, carried, hand } = useCogs(machine.loose, setMachine);

  return (
    <View style={styles.screen}>
      <GestureDetector gesture={gesture}>
        <Canvas style={StyleSheet.absoluteFill}>
          <Landscape {...window} />
          <Board machine={machine} carried={carried} hand={hand} />
          <Launch machine={machine} flying={stage === 'flight' && !away} />
        </Canvas>
      </GestureDetector>
      {/* The big confetti (#85) goes here, while stage === 'flight' && !away. */}

      {isReady(machine) && (
        <StartButton waiting={stage === 'placing'} onPress={() => setMachine(pressStart)} />
      )}
      <View style={styles.bubble} pointerEvents="none">
        <Text style={styles.bubbleText}>{machineBubble(machine)}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Natrag na brojeve"
        onPress={onLeave}
        style={styles.home}
      >
        <Icon paths={[HOUSE]} size={38} color="#12304A" />
      </Pressable>
      {stage === 'landed' && allSaid && (
        <View style={styles.after}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Još jednom"
            onPress={() => setMachine(emptyMachine())}
            style={styles.again}
          >
            <Icon paths={AGAIN} size={44} color="#12304A" />
          </Pressable>
          <NextButton onPress={onLeave} />
        </View>
      )}
    </View>
  );
}

type Change = (change: (now: ReturnType<typeof emptyMachine>) => typeof now) => void;

/**
 * A finger on a peg places a cog, as on the counting screen. A finger on a loose cog picks it up:
 * lifted over the pegs it goes there, lifted in the row it was a tap and goes on the first free peg.
 */
function useCogs(loose: number[], change: Change) {
  const [carried, setCarried] = useState<number>();
  const hand = useSharedValue<Point>({ x: 0, y: 0 });
  const held = useRef<{ finger: number; place: number }>(undefined);
  const justOpened = useJustOpened(); // the map has its card where the pegs are

  const latest = useRef(loose);
  useEffect(() => {
    latest.current = loose;
  }, [loose]);

  const down = useCallback(
    ({ id, x, y }: Point & { id: number }) => {
      if (justOpened()) return;
      if (isOnPegs({ x, y })) return change((now) => placeOnMachine(now, pegUnder({ x, y })));
      const place = nearestPlace({ x, y }, latest.current);
      if (held.current || place === undefined || !isInRow({ x, y })) return;
      held.current = { finger: id, place };
      hand.set({ x, y });
      setCarried(place);
    },
    [justOpened, change, hand],
  );
  const move = useCallback(
    ({ id, x, y }: Point & { id: number }) => {
      if (held.current?.finger === id) hand.set({ x, y });
    },
    [hand],
  );
  const cancel = useCallback(({ id }: { id: number }) => {
    if (held.current?.finger !== id) return;
    held.current = undefined;
    setCarried(undefined);
  }, []);
  const up = useCallback(
    (touch: Point & { id: number }) => {
      if (held.current?.finger !== touch.id) return;
      const { place } = held.current;
      cancel(touch);
      if (isOnPegs(touch)) change((now) => placeOnMachine(now, pegUnder(touch), place));
      else if (isInRow(touch)) change((now) => placeOnMachine(now, undefined, place));
    },
    [cancel, change],
  );

  return { gesture: useFingers({ down, move, up, cancel }), carried, hand };
}

/** It pulses while it waits for the child, and stays on the machine until the next game. */
function StartButton({ waiting, onPress }: { waiting: boolean; onPress: () => void }) {
  const scale = useSharedValue(1);
  const pulse = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  useEffect(() => {
    if (!waiting) return;
    scale.set(withRepeat(withTiming(1.08, { duration: 500 }), -1, true));
    return () => {
      cancelAnimation(scale);
      scale.set(1);
    };
  }, [scale, waiting]);

  return (
    <Animated.View style={[styles.start, pulse]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Pokreni raketu"
        disabled={!waiting}
        onPress={onPress}
      >
        <Canvas style={styles.startPicture} pointerEvents="none">
          <Group transform={[{ translateX: -BUTTON.x }, { translateY: -BUTTON.y }]}>
            {button.map((shape) => (
              <Drawn key={shape.path} {...shape} />
            ))}
          </Group>
        </Canvas>
      </Pressable>
    </Animated.View>
  );
}

const BUTTON = { x: 244, y: 320, width: 272, height: 100 }; // the viewBox of gumb.svg

const AGAIN = ['M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8', 'M21 3v5h-5'];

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
    left: 140,
    top: 28,
    paddingVertical: 14,
    paddingHorizontal: 30,
    borderRadius: 36,
    backgroundColor: '#FFFFFF',
  },
  bubbleText: { fontFamily: 'Baloo2_700Bold', color: '#12304A', fontSize: 34, lineHeight: 44 },
  start: { position: 'absolute', left: MACHINE.x + BUTTON.x, top: MACHINE.y + BUTTON.y },
  startPicture: { width: BUTTON.width, height: BUTTON.height },
  after: { position: 'absolute', right: 32, top: 28, flexDirection: 'row', gap: 20 },
  again: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
});
