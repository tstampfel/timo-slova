import { Canvas, Group } from '@shopify/react-native-skia';
import { memo, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  type SharedValue,
  useAnimatedStyle,
  useDerivedValue,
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
import { Paper } from './Paper';
import { type Motion, SNAP_MS, useHand } from './useHand';

const FADE_MS = 500;

/** Room around the picture for what leaves its box when it is alive, such as a hat or smoke. */
const SPILL = 48;
/** Room around the places for the yellow edge of the one that glows. */
const ROOM = 14;

type PuzzleProps = {
  round: JigsawRound;
  open: boolean;
  done: boolean;
  glowing?: number;
  onTake: (piece: number) => void;
  onLetGo: (piece: number, how: Landing) => void;
};

/** The board and the pieces. The whole screen feels the touches, so a drag may start anywhere. */
export function Puzzle({ round, open, done, glowing, onTake, onLetGo }: PuzzleProps) {
  const { letter, cut, spots, tilts } = round;
  const pieces = useMemo(() => cutPicture(cut), [cut]);
  const [on] = useState(() => ({
    cut,
    pieces,
    tilts,
    homes: homesOf(cut, spots),
    places: pieces.map(({ middle }) => toScreen(middle)),
  }));
  const { gesture, motions, top } = useHand({ on, open, onTake, onLetGo });
  return (
    <GestureDetector gesture={gesture}>
      <View style={StyleSheet.absoluteFill} collapsable={false}>
        <BoardPicture letter={letter} pieces={pieces} glowing={glowing} />
        <PiecesPicture pieces={pieces} letter={letter} motions={motions} top={top} />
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
          <Paper />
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

/**
 * All pieces in one canvas over the screen. The one touched last is drawn after the others. A zIndex
 * for it would do harm: Android then takes the other views off the screen and puts them back, and
 * each canvas starts again empty.
 *
 * So every piece is here twice: among the others, and once more after all of them. The one of the
 * two that is not needed is far off the screen, where Skia skips it.
 */
const PiecesPicture = memo(function PiecesPicture({ pieces, letter, motions, top }: PiecesProps) {
  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      {[false, true].map((above) =>
        pieces.map((piece, i) => (
          <MovedPiece
            key={`${above} ${i}`}
            {...{ piece, letter, top, above }}
            place={i}
            motion={motions[i]}
          />
        )),
      )}
    </Canvas>
  );
});
type PiecesProps = {
  pieces: Piece[];
  letter: Glyph;
  motions: Motion[];
  top: SharedValue<number | null>;
};

const FAR = -10_000;

/** A piece on the screen, where `motion` says. It grows and turns around its middle. */
function MovedPiece({ piece, letter, place, motion, top, above }: MovedProps) {
  const { middle } = piece;
  const transform = useDerivedValue(() => {
    const isHere = (top.get() === place) === above;
    return [
      { translateX: isHere ? motion.x.get() : FAR },
      { translateY: motion.y.get() },
      { rotate: (motion.tilt.get() * Math.PI) / 180 },
      { scale: motion.scale.get() },
      { translateX: -middle.x },
      { translateY: -middle.y },
    ];
  });
  return (
    <Group transform={transform}>
      <PieceDrawing piece={piece} letter={letter} lifted={motion.lifted} />
    </Group>
  );
}
type MovedProps = Pick<PiecesProps, 'letter' | 'top'> & {
  piece: Piece;
  place: number;
  motion: Motion;
  above: boolean;
};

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
  living: around(SPILL),
  fill: { flex: 1 },
});
