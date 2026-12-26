import { Group, type SkPicture } from '@shopify/react-native-skia';
import { type SharedValue, useDerivedValue } from 'react-native-reanimated';

import type { Piece } from '../engine/jigsaw';
import type { Glyph } from '../types';
import { PieceDrawing } from './JigsawDrawings';
import type { Motion } from './useHand';

export type PiecesProps = {
  pieces: Piece[];
  letter: Glyph;
  motions: Motion[];
  top: SharedValue<number | null>; // the piece touched last, drawn above the others
  picture?: SkPicture; // see PieceDrawing
};

/** All pieces of a puzzle, each where its motion says. */
export function PiecesDrawing({ pieces, motions, ...props }: PiecesProps) {
  return (
    // Skia sorts by zIndex only inside a group, not at the top of a canvas.
    <Group>
      {pieces.map((piece, place) => (
        <MovedPiece key={place} {...props} piece={piece} place={place} motion={motions[place]} />
      ))}
    </Group>
  );
}

type MovedProps = Omit<PiecesProps, 'pieces' | 'motions'> & {
  piece: Piece;
  place: number;
  motion: Motion;
};

/** It grows and turns around its middle. */
function MovedPiece({ piece, letter, place, motion, top, picture }: MovedProps) {
  const { middle } = piece;
  const zIndex = useDerivedValue(() => (top.get() === place ? 1 : 0));
  const transform = useDerivedValue(() => [
    { translateX: motion.x.get() },
    { translateY: motion.y.get() },
    { rotate: (motion.tilt.get() * Math.PI) / 180 },
    { scale: motion.scale.get() },
    { translateX: -middle.x },
    { translateY: -middle.y },
  ]);
  return (
    <Group zIndex={zIndex} transform={transform}>
      <PieceDrawing piece={piece} letter={letter} lifted={motion.lifted} picture={picture} />
    </Group>
  );
}
