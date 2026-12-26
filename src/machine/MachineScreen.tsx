import { Canvas, Group } from '@shopify/react-native-skia';
import { useCallback, useEffect, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { Confetti } from '../confetti/Confetti';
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
import { AgainButton } from '../ui/AgainButton';
import { HOUSE, Icon } from '../ui/Icon';
import { NextButton } from '../ui/NextButton';
import { StillCanvas } from '../ui/StillCanvas';
import { useJustOpened } from '../ui/useJustOpened';
import { sayAll, stop } from '../voice';
import { afterSpeech } from '../voice/afterSpeech';
import { useAway } from '../voice/useAway';
import { button } from './drawings';
import {
  AWAY_MS,
  DOWN_MS,
  isOnPegs,
  MACHINE,
  PEGS,
  placeUnder,
  STARS_AROUND,
  UP_MS,
} from './layout';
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

  // The screen is still seen for a moment while it closes. The step stays as it is until then, and
  // the confetti is only hidden: see `hidden` in Confetti.
  const [leaving, setLeaving] = useState(false);
  const leave = useCallback(() => {
    setLeaving(true);
    onLeave();
  }, [onLeave]);
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      leave();
      return true; // the router has nothing left to do
    });
    return () => back.remove();
  }, [leave]);
  const closing = leaving && stage !== 'landed'; // after landing no step follows

  useEffect(() => {
    if (away || closing) return; // after the background this step starts again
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
  }, [machine, stage, away, closing]);

  useEffect(() => {
    if (stage === 'landed') finishGame('machine');
  }, [stage]);

  // As on the counting screen, a finger acts when it lands: on a peg, or on a cog in the row.
  const justOpened = useJustOpened(); // the map has its card where the pegs are
  const down = useCallback(
    (touch: Point) => {
      if (justOpened()) return;
      const place = placeUnder(touch);
      if (isOnPegs(touch)) setMachine((now) => placeOnMachine(now, pegUnder(touch)));
      else if (place !== undefined) setMachine((now) => placeOnMachine(now, undefined, place));
    },
    [justOpened],
  );
  const gesture = useFingers(down);
  const start = useCallback(() => setMachine(pressStart), []);

  return (
    <View style={styles.screen}>
      <StillCanvas style={StyleSheet.absoluteFill} pointerEvents="none">
        <Landscape {...window} />
      </StillCanvas>
      {/* Mounted once per launch, also when the flight starts again after the background. */}
      {stage === 'flight' && <Confetti size="big" around={STARS_AROUND} hidden={leaving} />}
      <GestureDetector gesture={gesture}>
        <Canvas style={StyleSheet.absoluteFill}>
          <Board machine={machine} />
          <Launch machine={machine} flying={stage === 'flight' && !away} />
        </Canvas>
      </GestureDetector>

      {isReady(machine) && <StartButton waiting={stage === 'placing'} onPress={start} />}
      <View style={styles.bubble} pointerEvents="none">
        <Text style={styles.bubbleText}>{machineBubble(machine)}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Natrag na brojeve"
        onPress={leave}
        style={styles.home}
      >
        <Icon paths={[HOUSE]} size={38} color="#12304A" />
      </Pressable>
      {stage === 'landed' && allSaid && (
        <View style={styles.after}>
          <AgainButton onPress={() => setMachine(emptyMachine())} />
          <NextButton onPress={leave} />
        </View>
      )}
    </View>
  );
}

/**
 * It pulses while it waits for the child, and stays on the machine until the next game. Not a
 * Pressable, for the same reason as FinishButton. Keep `onPress` stable; it ignores a late press.
 */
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

  const gesture = useFingers(onPress);
  return (
    <Animated.View style={[styles.start, pulse]}>
      <GestureDetector gesture={gesture}>
        <View
          collapsable={false}
          accessible
          accessibilityRole="button"
          accessibilityLabel="Pokreni raketu"
          accessibilityState={{ disabled: !waiting }}
          // The click of a screen reader is not a touch.
          accessibilityActions={ACTIVATE}
          onAccessibilityAction={onPress}
        >
          <StillCanvas style={styles.startPicture} pointerEvents="none">
            <Group transform={[{ translateX: -BUTTON.x }, { translateY: -BUTTON.y }]}>
              {button.map((shape) => (
                <Drawn key={shape.path} {...shape} />
              ))}
            </Group>
          </StillCanvas>
        </View>
      </GestureDetector>
    </Animated.View>
  );
}

const ACTIVATE = [{ name: 'activate' }];
const BUTTON = { x: 244, y: 320, width: 272, height: 100 }; // the viewBox of gumb.svg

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
  after: {
    position: 'absolute',
    right: 32,
    top: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
  },
});
