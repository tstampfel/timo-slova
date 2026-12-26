import {
  Canvas,
  DashPathEffect,
  Group,
  Path,
  Skia,
  type SkPathBuilder,
} from '@shopify/react-native-skia';
import { type ReactElement, useEffect, useMemo } from 'react';
import { StyleSheet } from 'react-native';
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
import { useDerivedValue, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

import {
  cancel,
  drag,
  draws,
  drop,
  EMPTY_INK,
  finish,
  hover,
  JOIN_MS,
  lift,
  MIN_REACH,
  moved,
  press,
} from '../canvas/ink';
import { follow, NO_WAY, startsRight, type Way } from '../engine/dots';
import type { Point } from '../types';
import { NEXT_EDGE } from './Dot';

/** One unit of src/canvas/ink.ts on the screen, as on the writing card: 100 units are 440 wide. */
export const INK_UNIT = 4.4;
export const LINE = { color: '#1F8A6D', width: 16 };

/**
 * How close to a dot a line reaches it, and how close to the dot reached last a line may start. What
 * looks like touching the next dot counts.
 */
export const TOUCH = NEXT_EDGE + LINE.width / 2;

const toInk = ({ x, y }: Point): Point => {
  'worklet';
  return { x: x / INK_UNIT, y: y / INK_UNIT };
};

// Curves through the midpoints between points, as on the writing card.
function addLine(path: SkPathBuilder, line: Point[]) {
  'worklet';
  if (line.length === 0) return;
  path.moveTo(line[0].x, line[0].y);
  for (let i = 1; i < line.length; i++) {
    const [from, to] = [line[i - 1], line[i]];
    path.quadTo(from.x, from.y, (from.x + to.x) / 2, (from.y + to.y) / 2);
  }
  const end = line[line.length - 1];
  path.lineTo(end.x, end.y);
}

// Keep it mounted for all pictures: it remembers when the pen was last used.
type Props = {
  dots: Point[]; // on the 1280 x 800 screen; a new list starts a new picture
  reached: number; // as told by onReach
  takesInk: boolean; // when false, the line being drawn is dropped and new ones are ignored
  // Keep both stable: a new gesture config resets the native handler, also in the middle of a touch.
  onReach: (way: Way) => void; // its lines are in ink units
  // A touch began at a wrong place, or a line ended between two dots. `inVain` when the child drew a
  // line, lifted, and it had reached nothing. A cancelled touch is not that: a palm may do it.
  onLost: (inVain: boolean) => void;
  finished?: ReactElement; // takes the place of the lines; not a ReactNode, or `false` would too
};

/**
 * The whole screen takes the line from dot to dot, by the rules of src/canvas/ink.ts. A touch that
 * does not begin at the right dot draws nothing and blocks nothing, so a hand may rest elsewhere.
 */
export function DotsCanvas({ dots, reached, takesInk, onReach, onLost, finished }: Props) {
  const targets = useSharedValue<Point[]>([]);
  const way = useSharedValue(NO_WAY);
  const ink = useSharedValue(EMPTY_INK); // its line begins at the dot reached last
  // Of the line of this touch. 'drawn' is a line in vain if it is lifted now: a finger or pen really
  // drew it, so it is not two joined taps. 'over' when it has reached a dot or was cancelled.
  const stage = useSharedValue<'new' | 'drawn' | 'over'>('new');
  const blocked = useSharedValue(!takesInk);
  const firstTouch = useSharedValue<TouchData | null>(null);
  const joinTimer = useSharedValue<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => scheduleOnUI(() => clearTimeout(joinTimer.get())), [joinTimer]);

  useEffect(() => {
    scheduleOnUI(() => {
      blocked.set(!takesInk);
      if (takesInk) return;
      clearTimeout(joinTimer.get());
      ink.set(drop(ink.get(), performance.now()));
    });
  }, [takesInk, blocked, joinTimer, ink]);

  // Also when the picture is finished, so its lines are never seen in the next one.
  const isFinished = !!finished;
  useEffect(() => {
    scheduleOnUI(() => {
      targets.set(dots.map(toInk));
      way.set(NO_WAY);
    });
  }, [dots, isFinished, targets, way]);

  const drawConfig = useMemo((): ManualGestureConfig => {
    const near = TOUCH / INK_UNIT;
    const waitForJoin = () => {
      'worklet';
      clearTimeout(joinTimer.get());
      joinTimer.set(
        setTimeout(() => {
          const { ink: empty, finished } = finish(ink.get());
          ink.set(empty);
          scheduleOnRN(onLost, finished !== null && stage.get() === 'drawn');
        }, JOIN_MS),
      );
    };
    const pressAt = (touch: TouchData, pointerType: PointerType) => {
      'worklet';
      const pen = pointerType === PointerType.STYLUS;
      const now = performance.now();
      const before = ink.get();
      if (blocked.get()) {
        if (pen) ink.set(hover(before, now));
        return;
      }
      const point = toInk(touch);
      // Only a line is joined. A tap is not, or the space between two taps could reach a dot.
      // The short end of a line that has just reached a dot is no tap.
      const tapped = before.pointer === null && stage.get() !== 'over' && !moved(before.line);
      const open = tapped ? { ...before, line: [] } : before;
      const { ink: next, finished } = press(open, touch.id, pen, point, now);
      if (next === open) return;
      if (next.joined === 0 && !startsRight(targets.get(), way.get(), point, near)) {
        // What a hand drew before goes away. A line of the pen waits on, as that of a finger does.
        if (pen) ink.set(hover(before.pen ? before : drop(before, now), now));
        scheduleOnRN(onLost, false);
        return;
      }
      clearTimeout(joinTimer.get());
      ink.set(next);
      if (next.joined > 0) return;
      // The line before was still waiting to be joined.
      if (finished && stage.get() === 'drawn') scheduleOnRN(onLost, true);
      stage.set('new');
    };
    return {
      onTouchesDown: (event) => {
        'worklet';
        // On Android the first touch still carries the previous gesture's pointer type.
        // onBegin follows at once with the right one.
        if (event.state === State.UNDETERMINED) firstTouch.set(event.changedTouches[0]);
        else pressAt(event.changedTouches[0], event.pointerType);
      },
      onBegin: (event) => {
        'worklet';
        const touch = firstTouch.get();
        if (touch) pressAt(touch, event.pointerType);
        firstTouch.set(null);
      },
      onTouchesMove: (event) => {
        'worklet';
        for (const touch of event.changedTouches) {
          const next = drag(ink.get(), touch.id, toInk(touch));
          if (next === ink.get()) continue;
          ink.set(next);
          // A resting hand or a tap reaches nothing, also when it is joined to a line.
          if (!draws(next)) continue;
          const after = follow(targets.get(), way.get(), next.line, near, MIN_REACH);
          if (after.way === way.get()) {
            if (stage.get() === 'new') stage.set('drawn');
            continue;
          }
          way.set(after.way);
          stage.set('over');
          const whole = after.way.reached === targets.get().length;
          ink.set(whole ? drop(next, performance.now()) : { ...next, line: after.rest, joined: 0 });
          scheduleOnRN(onReach, after.way);
        }
      },
      onTouchesUp: (event) => {
        'worklet';
        const next = lift(ink.get(), event.changedTouches[0].id, performance.now());
        if (next !== ink.get()) {
          ink.set(next);
          waitForJoin();
        }
        // End the gesture, so the next press begins a new one with its own pointer type.
        if (event.numberOfTouches === 0) GestureStateManager.fail(event.handlerTag);
      },
      onTouchesCancel: () => {
        'worklet';
        const next = cancel(ink.get(), performance.now());
        if (next !== ink.get()) {
          ink.set(next);
          stage.set('over');
          waitForJoin();
        }
      },
    };
  }, [targets, way, ink, stage, blocked, firstTouch, joinTimer, onReach, onLost]);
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

  const drawn = useDerivedValue(() => {
    const path = Skia.PathBuilder.Make();
    for (const line of [...way.get().lines, ink.get().line]) addLine(path, line);
    return path.build();
  });

  const stroke = { style: 'stroke', strokeCap: 'round', strokeJoin: 'round' } as const;
  const toDraw = [...dots.slice(Math.max(reached - 1, 0)), dots[0]];
  return (
    <GestureDetector gesture={gesture}>
      <Canvas style={StyleSheet.absoluteFill}>
        {finished ?? (
          <>
            <Path
              path={`M${toDraw.map(({ x, y }) => `${x} ${y}`).join(' L')}`}
              {...stroke}
              strokeWidth={5}
              color="#C3D0D8"
            >
              <DashPathEffect intervals={[4, 16]} />
            </Path>
            <Group transform={[{ scale: INK_UNIT }]}>
              <Path
                path={drawn}
                {...stroke}
                strokeWidth={LINE.width / INK_UNIT}
                color={LINE.color}
              />
            </Group>
          </>
        )}
      </Canvas>
    </GestureDetector>
  );
}
