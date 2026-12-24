import { Canvas, Path, type SkPathBuilder, usePathValue } from '@shopify/react-native-skia';
import { useLayoutEffect, useState } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import {
  GestureDetector,
  GestureStateManager,
  PointerType,
  State,
  useManualGesture,
} from 'react-native-gesture-handler';
import { useDerivedValue, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { Point } from '../types';
import {
  cancel,
  drag,
  EMPTY_INK,
  JOIN_MS,
  lift,
  press,
  type Size,
  toUnits,
  writingSquare,
} from './ink';

const INK_COLOR = '#12304A';
const KEPT_COLOR = '#1F8A6D';
const INK_WIDTH = 30 / 440; // of the writing square, from docs/design/Main.dc.html

type Props = {
  lines: Point[][]; // finished lines to keep on screen; the parent decides which ones stay
  onLine: (line: Point[]) => void; // called once per finished line
  style?: StyleProp<ViewStyle>;
};

export function WritingCanvas({ lines, onLine, style }: Props) {
  const size = useSharedValue<Size>({ width: 0, height: 0 });
  const ink = useSharedValue(EMPTY_INK);
  // A finished line stays visible here until the parent has rendered its answer to onLine.
  const handedOver = useSharedValue<Point[]>([]);
  const firstTouch = useSharedValue<{ id: number; point: Point } | null>(null);
  const joinTimer = useSharedValue<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [handOvers, setHandOvers] = useState(0);

  const handOver = (line: Point[]) => {
    onLine(line);
    setHandOvers((count) => count + 1); // same React batch as the parent's update
  };

  useLayoutEffect(() => {
    handedOver.set([]);
  }, [handOvers, handedOver]);

  const finish = (line: Point[]) => {
    'worklet';
    handedOver.set(line);
    scheduleOnRN(handOver, line);
  };

  const pressAt = (id: number, pen: boolean, point: Point) => {
    'worklet';
    const next = press(ink.get(), id, pen, toUnits(point, size.get()));
    if (next.ink === ink.get()) return;
    clearTimeout(joinTimer.get());
    ink.set(next.ink);
    if (next.finished) finish(next.finished);
  };

  const gesture = useManualGesture({
    onTouchesDown: (event) => {
      'worklet';
      const touch = event.changedTouches[0];
      if (event.state === State.UNDETERMINED) {
        // On Android the first touch still carries the previous gesture's pointer type.
        // onBegin follows at once with the right one.
        firstTouch.set({ id: touch.id, point: touch });
      } else {
        pressAt(touch.id, event.pointerType === PointerType.STYLUS, touch);
      }
    },
    onBegin: (event) => {
      'worklet';
      const touch = firstTouch.get();
      if (touch) pressAt(touch.id, event.pointerType === PointerType.STYLUS, touch.point);
      firstTouch.set(null);
    },
    onTouchesMove: (event) => {
      'worklet';
      for (const touch of event.changedTouches) {
        ink.set(drag(ink.get(), touch.id, toUnits(touch, size.get())));
      }
    },
    onTouchesUp: (event) => {
      'worklet';
      const lifted = lift(ink.get(), event.changedTouches[0].id);
      if (lifted !== ink.get()) {
        ink.set(lifted);
        joinTimer.set(
          setTimeout(() => {
            ink.set(EMPTY_INK);
            finish(lifted.line);
          }, JOIN_MS),
        );
      }
      // End the gesture, so the next press begins a new one with its own pointer type.
      if (event.numberOfTouches === 0) GestureStateManager.fail(event.handlerTag);
    },
    onTouchesCancel: () => {
      'worklet';
      ink.set(cancel(ink.get()));
    },
  });

  const livePath = usePathValue((path) => {
    'worklet';
    addLine(path, handedOver.get(), size.get());
    addLine(path, ink.get().line, size.get());
  });
  const keptPath = usePathValue((path) => {
    'worklet';
    for (const line of lines) addLine(path, line, size.get());
  });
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

const styles = StyleSheet.create({
  box: { flex: 1 },
});
