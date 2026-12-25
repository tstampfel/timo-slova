import { Canvas, Path, Skia, type SkPathBuilder } from '@shopify/react-native-skia';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import {
  GestureDetector,
  GestureStateManager,
  type HoverGestureConfig,
  type ManualGestureConfig,
  PointerType,
  State,
  type TouchData,
  useHoverGesture,
  useManualGesture,
  useSimultaneousGestures,
} from 'react-native-gesture-handler';
import {
  type SharedValue,
  useAnimatedReaction,
  useDerivedValue,
  useSharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

import type { Box } from '../strokes/free';
import type { Point } from '../types';
import {
  cancel,
  cardBox,
  drag,
  drop,
  EMPTY_INK,
  finish,
  hover,
  JOIN_MS,
  lift,
  moved,
  press,
  type Size,
  toUnits,
  writingSquare,
} from './ink';

const INK_COLOR = '#12304A';
const KEPT_COLOR = '#1F8A6D';
const INK_WIDTH = 30 / 440; // of the writing square, from docs/design/Main.dc.html

// Curves through the midpoints between points, so the ink has no corners at each sample.
function addLine(path: SkPathBuilder, line: Point[], size: Size) {
  'worklet';
  if (line.length === 0) return;
  const { left, top, side } = writingSquare(size);
  const x = (units: number) => left + (units / 100) * side;
  const y = (units: number) => top + (units / 100) * side;
  path.moveTo(x(line[0].x), y(line[0].y));
  for (let i = 1; i < line.length; i++) {
    const from = line[i - 1];
    const to = line[i];
    path.quadTo(x(from.x), y(from.y), x((from.x + to.x) / 2), y((from.y + to.y) / 2));
  }
  const end = line[line.length - 1];
  path.lineTo(x(end.x), y(end.y));
}

function inkPath(lines: Point[][], size: Size) {
  'worklet';
  const path = Skia.PathBuilder.Make();
  for (const line of lines) addLine(path, line, size);
  return path.build();
}

// Sent when a touch comes down, goes up or is cancelled. Never on a move, so it costs no frames.
export type TouchReport = {
  touches: number[]; // IDs of all touches on the card now
  drawing: { id: number; pen: boolean } | null;
  ignored: boolean; // the touch that just came down will not draw
};

// Keep it mounted for a whole lesson: it remembers when the pen was last used.
type Props = {
  lines: Point[][]; // finished lines to keep on screen; the parent decides which ones stay
  // Called once per finished line, not for accidental taps. `card` is the whole card, in units.
  onLine: (line: Point[], card?: Box) => void;
  takesInk?: boolean; // when false, the line being drawn is dropped and new ones are ignored
  // Set to true once a line gets away from its start, until the parent has answered. A resting hand
  // is a touch too, but it is not drawing.
  drawing?: SharedValue<boolean>;
  penAt?: SharedValue<Point | null>; // set to where the pointer is in the window while it draws
  onTouches?: (report: TouchReport) => void;
  style?: StyleProp<ViewStyle>;
};

export function WritingCanvas({
  lines,
  onLine,
  takesInk = true,
  drawing,
  penAt,
  onTouches,
  style,
}: Props) {
  const size = useSharedValue<Size>({ width: 0, height: 0 });
  const ink = useSharedValue(EMPTY_INK);
  const kept = useSharedValue<Point[][]>([]);
  // Finished lines stay here, in the ink colour, until the parent has rendered its answer to them.
  const handedOver = useSharedValue<Point[][]>([]);
  const answered = useSharedValue(0);
  const blocked = useSharedValue(!takesInk);
  const firstTouch = useSharedValue<TouchData | null>(null);
  const joinTimer = useSharedValue<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [answers, setAnswers] = useState(0);

  // Always the newest callbacks, and none after unmounting.
  const latest = useRef<Pick<Props, 'onLine' | 'onTouches'>>(null);
  useLayoutEffect(() => {
    latest.current = { onLine, onTouches };
    return () => {
      latest.current = null;
    };
  }, [onLine, onTouches]);
  useEffect(() => () => scheduleOnUI(() => clearTimeout(joinTimer.get())), [joinTimer]);

  const handOver = useCallback((line: Point[], on: Size) => {
    latest.current?.onLine(line, cardBox(on));
    setAnswers((count) => count + 1); // same React batch as the parent's update
  }, []);
  const reportTouches = useCallback((report: TouchReport) => {
    latest.current?.onTouches?.(report);
  }, []);

  // Both paths change in one UI step, so a line never blinks while it moves between them.
  useEffect(() => {
    scheduleOnUI(() => {
      kept.set(lines);
      handedOver.set(handedOver.get().slice(answers - answered.get()));
      answered.set(answers);
    });
  }, [lines, answers, kept, handedOver, answered]);

  useEffect(() => {
    scheduleOnUI(() => {
      blocked.set(!takesInk);
      if (takesInk) return;
      clearTimeout(joinTimer.get());
      ink.set(drop(ink.get(), performance.now()));
      penAt?.set(null);
    });
  }, [takesInk, blocked, joinTimer, ink, penAt]);

  // Memoized, because a new gesture config resets the native handler, also in the middle of a touch.
  const drawConfig = useMemo((): ManualGestureConfig => {
    const release = (finished: Point[] | null) => {
      'worklet';
      if (!finished) return;
      handedOver.set([...handedOver.get(), finished]);
      scheduleOnRN(handOver, finished, size.get());
    };
    const follow = (touch: TouchData) => {
      'worklet';
      if (ink.get().pointer !== touch.id || !moved(ink.get().line)) return;
      penAt?.set({ x: touch.absoluteX, y: touch.absoluteY });
    };
    const waitForJoin = () => {
      'worklet';
      clearTimeout(joinTimer.get());
      joinTimer.set(
        setTimeout(() => {
          const next = finish(ink.get());
          ink.set(next.ink);
          release(next.finished);
        }, JOIN_MS),
      );
    };
    const report = (touches: TouchData[], ignored = false) => {
      'worklet';
      const { pointer, pen } = ink.get();
      scheduleOnRN(reportTouches, {
        touches: touches.map((touch) => touch.id),
        drawing: pointer === null ? null : { id: pointer, pen },
        ignored,
      });
    };
    const pressAt = (touch: TouchData, pointerType: PointerType, touches: TouchData[]) => {
      'worklet';
      const pen = pointerType === PointerType.STYLUS;
      if (blocked.get()) {
        if (pen) ink.set(hover(ink.get(), performance.now()));
        report(touches, true);
        return;
      }
      const next = press(ink.get(), touch.id, pen, toUnits(touch, size.get()), performance.now());
      if (next.ink === ink.get()) {
        report(touches, true);
        return;
      }
      clearTimeout(joinTimer.get());
      ink.set(next.ink);
      release(next.finished);
      report(touches);
    };
    return {
      onTouchesDown: (event) => {
        'worklet';
        // On Android the first touch still carries the previous gesture's pointer type.
        // onBegin follows at once with the right one.
        if (event.state === State.UNDETERMINED) firstTouch.set(event.changedTouches[0]);
        else pressAt(event.changedTouches[0], event.pointerType, event.allTouches);
      },
      onBegin: (event) => {
        'worklet';
        const touch = firstTouch.get();
        if (touch) pressAt(touch, event.pointerType, [touch]);
        firstTouch.set(null);
      },
      onTouchesMove: (event) => {
        'worklet';
        for (const touch of event.changedTouches) {
          ink.set(drag(ink.get(), touch.id, toUnits(touch, size.get())));
          follow(touch);
        }
      },
      onTouchesUp: (event) => {
        'worklet';
        const lifted = event.changedTouches[0].id;
        const next = lift(ink.get(), lifted, performance.now());
        if (next !== ink.get()) {
          ink.set(next);
          penAt?.set(null);
          waitForJoin();
        }
        // On Android allTouches still holds the lifted one.
        report(event.allTouches.filter((touch) => touch.id !== lifted));
        // End the gesture, so the next press begins a new one with its own pointer type.
        if (event.numberOfTouches === 0) GestureStateManager.fail(event.handlerTag);
      },
      onTouchesCancel: () => {
        'worklet';
        const next = cancel(ink.get(), performance.now());
        if (next !== ink.get()) {
          ink.set(next);
          penAt?.set(null);
          waitForJoin();
        }
        report([]);
      },
    };
  }, [size, ink, handedOver, blocked, firstTouch, joinTimer, handOver, reportTouches, penAt]);
  const hoverConfig = useMemo(
    (): HoverGestureConfig => ({
      onUpdate: (event) => {
        'worklet';
        if (event.pointerType === PointerType.STYLUS) ink.set(hover(ink.get(), performance.now()));
      },
    }),
    [ink],
  );
  const gesture = useSimultaneousGestures(
    useManualGesture(drawConfig),
    useHoverGesture(hoverConfig),
  );

  // Runs per point, but writes only when a line starts or ends.
  useAnimatedReaction(
    () => moved(ink.get().line) || handedOver.get().length > 0,
    (now, before) => {
      if (now !== before) drawing?.set(now);
    },
  );

  const livePath = useDerivedValue(() =>
    inkPath([...handedOver.get(), ink.get().line], size.get()),
  );
  const keptPath = useDerivedValue(() => inkPath(kept.get(), size.get()));
  const strokeWidth = useDerivedValue(() => writingSquare(size.get()).side * INK_WIDTH);

  const stroke = { style: 'stroke', strokeCap: 'round', strokeJoin: 'round', strokeWidth } as const;
  return (
    <View style={[styles.box, style]}>
      <GestureDetector gesture={gesture}>
        <Canvas style={styles.box} onSize={size}>
          <Path path={keptPath} color={KEPT_COLOR} {...stroke} />
          <Path path={livePath} color={INK_COLOR} {...stroke} />
        </Canvas>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flex: 1 },
});
