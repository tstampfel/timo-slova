import type { ComponentProps } from 'react';
import { useWindowDimensions } from 'react-native';

import { writingSquare } from '../canvas/ink';
import type { MissingRow } from '../engine/whichMissing';
import { wayHome } from '../strokes/home';
import type { Glyph, Point } from '../types';
import { CARD_BOTTOM, GameScreen } from './GameScreen';
import { BOARD, ROW, rowCentres } from './layout';
import { MovingDigit, type Square } from './MovingDigit';
import { NumberRow } from './NumberRow';
import type { Round } from './round';
import { valueOf, whichMissingTask } from './tasks';
import { MOVE_MS } from './useRound';

type Props = Pick<ComponentProps<typeof GameScreen>, 'onDone' | 'onAgain' | 'onLeave'> & {
  rows: MissingRow[]; // each with another number missing
};

/** The rounds of "Koji nedostaje?": a row of numbers, and the written digit moves into its gap. */
export function WhichMissingScreen({ rows, ...rest }: Props) {
  const window = useWindowDimensions();
  const digit = ({ task, glyph, inRow, lines }: Round, cardTop: number) =>
    inRow && (
      <MovingDigit
        lines={lines}
        from={onCard(cardTop, window.height)}
        to={inGap(task.row!.indexOf(valueOf(task)), glyph, lines)}
        ms={MOVE_MS}
      />
    );
  return <GameScreen tasks={rows.map(whichMissingTask)} board={board} over={digit} {...rest} />;
}

const numberRow = ({ task, phase, lit }: Round) => (
  <NumberRow
    row={task.row!}
    missing={valueOf(task)}
    lit={phase === 'count' ? lit : phase === 'done' ? task.row!.length : 0}
  />
);

const board = { height: () => ROW.height, draw: numberRow };

const DIGIT_SIDE = 74; // larger than the numbers beside it, so it looks like the writing of the child

/** The writing square of the card. */
export function onCard(cardTop: number, screenHeight: number): Square {
  const height = screenHeight - CARD_BOTTOM - cardTop;
  const { left, top, side } = writingSquare({ width: BOARD.width, height });
  return { left: BOARD.left + left, top: cardTop + top, side };
}

/**
 * Brings the ink to the middle of a place in the row, counted from 0, in the normal size of the digit,
 * wherever and however big it was written on the card.
 */
export function inGap(place: number, { strokes }: Glyph, lines: Point[][]): Square {
  const { from, scale } = wayHome(lines, strokes);
  const side = DIGIT_SIDE * scale;
  const { x, y } = rowCentres[place];
  return {
    left: BOARD.left + ROW.border + x - (from.x / 100) * side,
    top: BOARD.top + ROW.border + y - (from.y / 100) * side,
    side,
  };
}
