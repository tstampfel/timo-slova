import { Canvas, Path, type SkPathBuilder, usePathValue } from '@shopify/react-native-skia';
import { useLayoutEffect, useState } from 'react';
import { type StyleProp, StyleSheet, type ViewStyle } from 'react-native';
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
import { cancel, drag, EMPTY_INK, JOIN_MS, lift, press, toUnits } from './ink';

const INK_COLOR = '#12304A';
const KEPT_COLOR = '#1F8A6D';
const INK_WIDTH = 30 / 808; // of the box width, from docs/design/Main.dc.html

type Size = { width: number; height: number };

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
  const strokeWidth = useDerivedValue(() => size.get().width * INK_WIDTH);

  const stroke = { style: 'stroke', strokeCap: 'round', strokeJoin: 'round', strokeWidth } as const;
  return (
    <GestureDetector gesture={gesture}>
      <Canvas style={[styles.box, style]} onSize={size}>
        <Path path={keptPath} color={KEPT_COLOR} {...stroke} />
        <Path path={livePath} color={INK_COLOR} {...stroke} />
      </Canvas>
    </GestureDetector>
  );
}

// Curves through the midpoints between points, so the ink has no corners at each sample.
function addLine(path: SkPathBuilder, line: Point[], { width, height }: Size) {
  'worklet';
  if (line.length === 0) return;
  const sx = width / 100;
  const sy = height / 100;
  path.moveTo(line[0].x * sx, line[0].y * sy);
  for (let i = 1; i < line.length; i++) {
    const from = line[i - 1];
    const to = line[i];
    path.quadTo(from.x * sx, from.y * sy, ((from.x + to.x) / 2) * sx, ((from.y + to.y) / 2) * sy);
  }
  const end = line[line.length - 1];
  path.lineTo(end.x * sx, end.y * sy);
}

const styles = StyleSheet.create({
  box: { flex: 1 },
});
