import { DashPathEffect, Group, Path, Picture, type SkPicture } from '@shopify/react-native-skia';
import { type SharedValue, useDerivedValue, useSharedValue } from 'react-native-reanimated';

import { modelInk } from '../build/BuildCard';
import type { Piece } from '../engine/jigsaw';
import { PICTURE, pictures } from '../reward/pictures';
import { RewardPicture } from '../reward/RewardDrawings';
import type { Glyph } from '../types';
import { Paper } from './Paper';

// Colours from docs/design/Slagalica.dc.html. Everything is drawn in the box of the reward picture.

const FRAME = '#FFFDF5';
const OUTLINE = '#34495A';
const YELLOW = '#FFC533';
export const BOARD_COLOR = '#FFF1C4';
const LINE = 4; // around a piece

const line = { style: 'stroke', strokeCap: 'round', strokeJoin: 'round' } as const;
const WHOLE = `M0 0H${PICTURE.width}V${PICTURE.height}H0Z`;

type LetterProps = { letter: Glyph; ms: SharedValue<number>; glows?: boolean };

/** The reward picture with the letter as Timo writes it. At 0 ms it is as on the pieces. */
export function LetterPicture({ letter, ms, glows }: LetterProps) {
  const picture = pictures[letter.id];
  const edge = { color: glowOf(letter.id), width: 48 };
  return (
    <RewardPicture
      picture={glows ? { ...picture, letter: { ...picture.letter, edge } } : picture}
      strokes={letter.strokes}
      ink={modelInk(letter)}
      ms={ms}
      still // only without growing: the parts move with `ms`
    />
  );
}

// On these pictures the letter is on something yellow.
const ON_YELLOW = ['S', 'V', 'Z', 'C', 'Č'];
const glowOf = (id: string) => (ON_YELLOW.includes(id) ? '#FFFFFF' : YELLOW);

/** What the pieces are cut from: the letter in its picture on the paper. Nothing in it moves. */
export function StillPicture({ letter }: { letter: Glyph }) {
  const ms = useSharedValue(0);
  return (
    <>
      <Paper />
      <LetterPicture letter={letter} ms={ms} />
    </>
  );
}

/**
 * One piece. `lifted` is 1 while the child has it: then it has a yellow edge and a shadow. `picture`
 * is StillPicture, recorded: it is much less work for each frame. Without it all is drawn anew.
 */
export function PieceDrawing({
  piece: { path },
  letter,
  lifted,
  picture,
}: {
  piece: Piece;
  letter: Glyph;
  lifted: SharedValue<number>;
  picture?: SkPicture;
}) {
  const shadow = useDerivedValue(() => 0.25 * lifted.get());
  return (
    <>
      <Path path={path} color="#12304A" opacity={shadow} transform={[{ translateY: 13 }]} />
      <Path path={path} {...line} strokeWidth={LINE + 14} color={YELLOW} opacity={lifted} />
      <Group clip={path}>
        {picture ? <Picture picture={picture} /> : <StillPicture letter={letter} />}
      </Group>
      <Path path={path} {...line} strokeWidth={LINE} color={OUTLINE} />
    </>
  );
}

const Dashes = ({ path }: { path: string }) => (
  <Path path={path} {...line} strokeWidth={3} color="#B7A777">
    <DashPathEffect intervals={[8, 8]} />
  </Path>
);

/** The places, dashed. The one at `glowing` shows where the piece goes. */
export function PlacesDrawing({ pieces, glowing }: { pieces: Piece[]; glowing?: number }) {
  return (
    <>
      {/* Every inner line is a side of one piece with knobs. Drawn twice, the dashes would close. */}
      {pieces
        .filter(({ knobs }) => knobs)
        .map(({ path }) => (
          <Dashes key={path} path={path} />
        ))}
      <Path path={WHOLE} {...line} strokeWidth={5} color={BOARD_COLOR} />
      <Dashes path={WHOLE} />
      {glowing !== undefined && (
        <>
          <Path path={pieces[glowing].path} color={YELLOW} opacity={0.45} />
          <Path path={pieces[glowing].path} {...line} strokeWidth={10} color={YELLOW} />
        </>
      )}
    </>
  );
}

/** The whole picture on its paper, over the pieces. Its letter glows. */
export function LivingDrawing({ letter, ms }: { letter: Glyph; ms: SharedValue<number> }) {
  return (
    <>
      {/* Over the lines around the pieces. */}
      <Path path={WHOLE} {...line} strokeWidth={LINE + 1} color={FRAME} />
      <Paper />
      <LetterPicture letter={letter} ms={ms} glows />
    </>
  );
}
