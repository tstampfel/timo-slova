import { Atlas, Canvas, Group, useRSXformBuffer, useTexture } from '@shopify/react-native-skia';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import {
  useDerivedValue,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
} from 'react-native-reanimated';

import type { ConfettiSize } from '../engine/confetti';
import type { Point } from '../types';
import { CONFETTI_MS, pieces, placeAt } from './pieces';
import { CELL, cellOf, SHARP, Sheet, SHEET } from './Sheet';

const FADE_MS = 400;

type Props = {
  size: ConfettiSize;
  around: Point; // the middle of the picture, on the 1280 x 800 screen of the designs
  // Where the still stars are, on the same screen, if they would be hidden beside the picture.
  // Keep it stable: new places start the drawing again.
  stars?: Point[];
  // Set it when the child leaves, and keep the confetti mounted until the screen is gone. A view
  // that is removed while its screen closes is still drawn by Android, in front of all others.
  hidden?: boolean;
};

/**
 * Plays once over the whole screen when it is mounted, and takes its canvas away at the end. Put it
 * before everything that it must not cover, and hide it to end it early.
 */
export function Confetti({ size, around, stars, hidden = false }: Props) {
  const kind = useReducedMotion() ? 'still' : size;
  const [over, setOver] = useState(false);
  useEffect(() => {
    const end = setTimeout(() => setOver(true), CONFETTI_MS[kind]);
    return () => clearTimeout(end);
  }, [kind]);
  return over ? null : <Pieces kind={kind} around={around} stars={stars} hidden={hidden} />;
}

type PiecesProps = Omit<Props, 'size'> & { kind: ConfettiSize | 'still' };

function Pieces({ kind, around: { x, y }, stars, hidden }: PiecesProps) {
  const all = useMemo(() => pieces(kind, { x, y }, stars), [kind, x, y, stars]);
  const cells = useMemo(() => all.map(cellOf), [all]);
  const image = useTexture(<Sheet />, SHEET);

  const ms = useSharedValue(0);
  // Added up, because every render starts the callback's own timeSinceFirstFrame again.
  const clock = useFrameCallback(({ timeSincePreviousFrame }) => {
    ms.set(ms.get() + (timeSincePreviousFrame ?? 0));
  }, kind !== 'still');
  // Not with the argument above: it only counts at the start.
  useEffect(() => {
    if (hidden) clock.setActive(false);
  }, [hidden, clock]);

  const places = useRSXformBuffer(all.length, (place, i) => {
    'worklet';
    const { x, y, angle } = placeAt(all[i], ms.get());
    const cos = (Math.cos(angle) * all[i].scale) / SHARP;
    const sin = (Math.sin(angle) * all[i].scale) / SHARP;
    // It turns around the middle of its cell, which has to land on x and y.
    const middle = CELL / 2;
    place.set(cos, sin, x - (cos - sin) * middle, y - (sin + cos) * middle);
  });
  const opacity = useDerivedValue(() => Math.min((CONFETTI_MS[kind] - ms.get()) / FADE_MS, 1));

  const { width, height } = useWindowDimensions();
  return (
    <Canvas style={[StyleSheet.absoluteFill, hidden && styles.hidden]} pointerEvents="none">
      <Group transform={[{ scaleX: width / 1280 }, { scaleY: height / 800 }]}>
        <Atlas image={image} sprites={cells} transforms={places} opacity={opacity} />
      </Group>
    </Canvas>
  );
}

const styles = StyleSheet.create({ hidden: { opacity: 0 } });
