import { Canvas, Group } from '@shopify/react-native-skia';
import { memo, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { cutPicture, type JigsawRound, type Landing, type Piece } from '../engine/jigsaw';
import { PICTURE } from '../reward/pictures';
import type { Glyph } from '../types';
import { StillCanvas } from '../ui/StillCanvas';
import { useClock } from '../ui/useClock';
import { LetterPicture, LivingDrawing, PieceDrawing, PlacesDrawing } from './JigsawDrawings';
import { BOARD, homesOf, toScreen } from './layout';
import { type Motion, SNAP_MS, useHand } from './useHand';

const FADE_MS = 500;

/** Room around the picture for what leaves its box when it is alive, such as a hat or smoke. */
const SPILL = 48;
/** Room around a piece for its yellow edge and its shadow. */
const ROOM = 14;

type PuzzleProps = {
  round: JigsawRound;
  open: boolean;
  done: boolean;
  touched?: number;
  glowing?: number;
  onTake: (piece: number) => void;
  onLetGo: (piece: number, how: Landing) => void;
};

/** The board and the pieces. The whole screen feels the touches, so a drag may start anywhere. */
export function Puzzle({ round, open, done, touched, glowing, onTake, onLetGo }: PuzzleProps) {
  const { letter, cut, spots, tilts } = round;
  const pieces = useMemo(() => cutPicture(cut), [cut]);
  const [on] = useState(() => ({
    cut,
    homes: homesOf(cut, spots),
    places: pieces.map(({ middle }) => toScreen(middle)),
  }));
  const { gesture, motions } = useHand({ on, tilts, open, onTake, onLetGo });
  return (
    <GestureDetector gesture={gesture}>
      <View style={StyleSheet.absoluteFill} collapsable={false}>
        <BoardPicture letter={letter} pieces={pieces} glowing={glowing} />
        {pieces.map((piece, i) => (
          <PieceView
            key={i}
            piece={piece}
            letter={letter}
            motion={motions[i]}
            onTop={touched === i}
          />
        ))}
        {done && <LivingPicture letter={letter} />}
      </View>
    </GestureDetector>
  );
}

/** The faint picture and the empty places on the board. */
const BoardPicture = memo(function BoardPicture({ letter, pieces, glowing }: BoardProps) {
  const ms = useSharedValue(0);
  return (
    <>
      <Canvas style={[styles.board, styles.faint]} pointerEvents="none">
        <Group transform={[{ scale: BOARD.scale }]}>
          <LetterPicture letter={letter} ms={ms} />
        </Group>
      </Canvas>
      <StillCanvas style={styles.places} pointerEvents="none">
        <Group transform={inCanvas(-ROOM, -ROOM)}>
          <PlacesDrawing pieces={pieces} glowing={glowing} />
        </Group>
      </StillCanvas>
    </>
  );
});
type BoardProps = { letter: Glyph; pieces: Piece[]; glowing?: number };

/** Draws at the scale of the board, with this point of the picture in the corner of the canvas. */
const inCanvas = (left: number, top: number) => [
  { scale: BOARD.scale },
  { translateX: -left },
  { translateY: -top },
];

/** A piece on the screen, where `motion` says. It takes no touches itself: see useHand. */
const PieceView = memo(function PieceView({ piece, letter, motion, onTop }: PieceProps) {
  const { box, middle } = piece;
  const [left, top] = [box.left - ROOM, box.top - ROOM];
  const size = {
    width: (box.right + ROOM - left) * BOARD.scale,
    height: (box.bottom + ROOM - top) * BOARD.scale,
  };
  const place = useAnimatedStyle(() => ({
    transform: [
      { translateX: motion.x.get() - size.width / 2 },
      { translateY: motion.y.get() - size.height / 2 },
      { rotate: `${motion.tilt.get()}deg` },
      { scale: motion.scale.get() / BOARD.scale },
      // First its middle comes to that of the canvas, so it grows and turns around its middle.
      { translateX: size.width / 2 - (middle.x - left) * BOARD.scale },
      { translateY: size.height / 2 - (middle.y - top) * BOARD.scale },
    ],
  }));
  return (
    <Animated.View
      accessible
      accessibilityLabel="Dio slagalice"
      pointerEvents="none"
      style={[styles.piece, size, onTop && styles.onTop, place]}
    >
      <Canvas style={size}>
        <Group transform={inCanvas(left, top)}>
          <PieceDrawing piece={piece} letter={letter} lifted={motion.lifted} />
        </Group>
      </Canvas>
    </Animated.View>
  );
});
type PieceProps = { piece: Piece; letter: Glyph; motion: Motion; onTop: boolean };

/**
 * The finished picture comes over the pieces when the last one is in its place, so the lines between
 * them fade. Then it comes to life.
 */
function LivingPicture({ letter }: { letter: Glyph }) {
  const { ms, still } = useClock(true, -SNAP_MS - FADE_MS);
  const opacity = useSharedValue(still ? 1 : 0);
  const appearing = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  useEffect(() => {
    if (!still) opacity.set(withDelay(SNAP_MS, withTiming(1, { duration: FADE_MS })));
  }, [still, opacity]);
  return (
    <Animated.View style={[styles.living, appearing]} pointerEvents="none">
      <Canvas style={styles.fill}>
        <Group transform={inCanvas(-SPILL, -SPILL)}>
          <LivingDrawing letter={letter} ms={ms} />
        </Group>
      </Canvas>
    </Animated.View>
  );
}

const around = (room: number) => ({
  position: 'absolute' as const,
  left: BOARD.left - room * BOARD.scale,
  top: BOARD.top - room * BOARD.scale,
  width: (PICTURE.width + 2 * room) * BOARD.scale,
  height: (PICTURE.height + 2 * room) * BOARD.scale,
});

const styles = StyleSheet.create({
  board: around(0),
  faint: { opacity: 0.16 },
  places: around(ROOM),
  piece: { position: 'absolute', left: 0, top: 0 },
  onTop: { zIndex: 1 },
  living: { ...around(SPILL), zIndex: 2 },
  fill: { flex: 1 },
});
