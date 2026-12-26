import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  GestureStateManager,
  type ManualGestureConfig,
  useManualGesture,
} from 'react-native-gesture-handler';
import {
  Easing,
  makeMutable,
  type SharedValue,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

import type { Landing } from '../engine/jigsaw';
import type { Point } from '../types';
import { cancel, EMPTY_TABLE, heldAt, type LetGo, lift, move, type On, press } from './hand';
import { BOARD, LOOSE, PICKED } from './layout';

const LIFT_MS = 120; // it grows and stands straight
const GLIDE_MS = 380; // back to where it lay
/** How long a piece takes to its place when it is let go beside it or its place is tapped. */
export const SNAP_MS = 180;

/** Where a piece is on the screen. Everything here changes on the UI thread. */
export type Motion = {
  x: SharedValue<number>; // of its middle
  y: SharedValue<number>;
  scale: SharedValue<number>; // of the picture
  tilt: SharedValue<number>; // degrees
  lifted: SharedValue<number>; // 1 while it is touched, moved or picked
};

type Props = {
  on: On; // keep it stable
  open: boolean; // when false, a held piece goes back and no touch takes one
  onTake: (piece: number) => void;
  onLetGo: (piece: number, how: Landing) => void;
};

/**
 * Moves the pieces of one puzzle: with a drag, or with a tap on a piece and one on its place. See
 * hand.ts for the rules. Android takes all touches away when a hand rests on the tablet: then the
 * piece glides back.
 */
export function useHand({ on, open, onTake, onLetGo }: Props) {
  const still = useReducedMotion();
  const [motions] = useState<Motion[]>(() =>
    on.homes.map(({ x, y }, piece) => ({
      x: makeMutable(x),
      y: makeMutable(y),
      scale: makeMutable(LOOSE),
      tilt: makeMutable(on.tilts[piece]),
      lifted: makeMutable(0),
    })),
  );
  const table = useSharedValue(EMPTY_TABLE);
  const takes = useSharedValue(false);
  const top = useSharedValue<number | null>(null); // touched last, so it is above the others

  // Always the newest callbacks, and none after unmounting.
  const latest = useRef<Pick<Props, 'onTake' | 'onLetGo'>>(null);
  useLayoutEffect(() => {
    latest.current = { onTake, onLetGo };
    return () => {
      latest.current = null;
    };
  }, [onTake, onLetGo]);

  // Memoized, because a new gesture config resets the native handler, also in the middle of a touch.
  const { config, close } = useMemo(() => {
    const taken = (piece: number) => latest.current?.onTake(piece);
    const wasLetGo = (piece: number, how: Landing) => latest.current?.onLetGo(piece, how);

    const to = (end: number, duration: number) => {
      'worklet';
      return still ? end : withTiming(end, { duration, easing: Easing.out(Easing.quad) });
    };
    const goTo = (piece: number, at: Point, scale: number, ms: number) => {
      'worklet';
      const motion = motions[piece];
      motion.x.set(to(at.x, ms));
      motion.y.set(to(at.y, ms));
      motion.scale.set(to(scale, ms));
      motion.lifted.set(to(0, ms));
    };
    const visit = (piece: number, place: Point) => {
      'worklet';
      const { x, y, scale, lifted } = motions[piece];
      const home = on.homes[piece];
      if (still) return goTo(piece, home, LOOSE, 0);
      const thereAndBack = (there: number, back: number) => {
        'worklet';
        return withSequence(
          withTiming(there, { duration: GLIDE_MS, easing: Easing.out(Easing.quad) }),
          withTiming(back, { duration: GLIDE_MS, easing: Easing.inOut(Easing.quad) }),
        );
      };
      x.set(thereAndBack(place.x, home.x));
      y.set(thereAndBack(place.y, home.y));
      scale.set(thereAndBack(BOARD.scale, LOOSE));
      lifted.set(thereAndBack(1, 0));
    };
    const land = ({ piece, how, to: place }: LetGo) => {
      'worklet';
      if (how === 'in') goTo(piece, on.places[piece], BOARD.scale, SNAP_MS);
      else if (place !== undefined) visit(piece, on.places[place]);
      else if (how !== 'picked') goTo(piece, on.homes[piece], LOOSE, GLIDE_MS);
      scheduleOnRN(wasLetGo, piece, how);
    };
    const drop = () => {
      'worklet';
      const after = cancel(table.get());
      table.set(after.table);
      if (after.let) land(after.let);
    };

    const touched = (id: number, at: Point) => {
      'worklet';
      const before = table.get();
      const now = press(before, on, id, at, performance.now());
      table.set(now);
      const piece = now.touch?.piece ?? null;
      if (now === before || piece === null) return;
      if (before.picked !== null && before.picked !== piece) {
        goTo(before.picked, on.homes[before.picked], LOOSE, GLIDE_MS);
      }
      top.set(piece);
      const { x, y, scale, tilt, lifted } = motions[piece];
      x.set(to(on.homes[piece].x, LIFT_MS)); // it may still be on its way there
      y.set(to(on.homes[piece].y, LIFT_MS));
      scale.set(to(PICKED, LIFT_MS));
      tilt.set(to(0, LIFT_MS));
      lifted.set(to(1, LIFT_MS));
      scheduleOnRN(taken, piece);
    };
    const moved = (id: number, at: Point) => {
      'worklet';
      const before = table.get().touch;
      table.set(move(table.get(), id, at));
      const { touch } = table.get();
      if (!touch || touch === before || !touch.dragging) return;
      const { x, y, scale } = motions[touch.piece];
      if (!before?.dragging) scale.set(to(BOARD.scale, LIFT_MS));
      const middle = heldAt(touch, on.homes);
      x.set(middle.x);
      y.set(middle.y);
    };

    const config: ManualGestureConfig = {
      onTouchesDown: ({ changedTouches, numberOfTouches }) => {
        'worklet';
        if (!takes.get()) return;
        // The first finger on an empty screen: one that is still held here was lost.
        if (numberOfTouches === changedTouches.length) drop();
        for (const touch of changedTouches) touched(touch.id, touch);
      },
      onTouchesMove: ({ changedTouches }) => {
        'worklet';
        for (const touch of changedTouches) moved(touch.id, touch);
      },
      onTouchesUp: ({ changedTouches, numberOfTouches, handlerTag }) => {
        'worklet';
        for (const touch of changedTouches) {
          const after = lift(table.get(), on, touch.id, performance.now());
          table.set(after.table);
          if (after.let) land(after.let);
        }
        // End the gesture, so the next touch begins a new one.
        if (numberOfTouches === 0) GestureStateManager.fail(handlerTag);
      },
      onTouchesCancel: () => {
        'worklet';
        drop();
      },
    };
    const close = () => {
      'worklet';
      const { picked } = table.get();
      drop();
      if (picked === null) return;
      table.set({ ...table.get(), picked: null });
      goTo(picked, on.homes[picked], LOOSE, GLIDE_MS);
    };
    return { config, close };
  }, [on, motions, still, table, takes, top]);

  useEffect(() => {
    scheduleOnUI(() => {
      takes.set(open);
      if (!open) close();
    });
  }, [open, takes, close]);

  return { gesture: useManualGesture(config), motions, top };
}
