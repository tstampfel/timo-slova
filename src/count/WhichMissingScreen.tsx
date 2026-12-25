import type { ComponentProps } from 'react';
import { useWindowDimensions } from 'react-native';

import { writingSquare } from '../canvas/ink';
import type { MissingRow } from '../engine/whichMissing';
import { scaleToFit } from '../strokes/shrink';
import type { Point } from '../types';
import { CARD_BOTTOM, GameScreen } from './GameScreen';
import { BOARD, ROW, rowCentres } from './layout';
import { MovingDigit, type Square } from './MovingDigit';
import { NumberRow } from './NumberRow';
import type { Round } from './round';
import { whichMissingTask } from './tasks';
import { MOVE_MS } from './useRound';

type Props = Pick<ComponentProps<typeof GameScreen>, 'onDone' | 'onNext' | 'onHome'> & {
  rows: MissingRow[]; // each with another number missing
};

/** The rounds of "Koji nedostaje?": a row of numbers, and the written digit moves into its gap. */
export function WhichMissingScreen({ rows, ...rest }: Props) {
  const window = useWindowDimensions();
  const digit = ({ value, task, inRow, lines }: Round, cardTop: number) =>
    inRow && (
      <MovingDigit
        lines={lines}
        from={onCard(cardTop, window.height)}
        to={inGap(task.row!.indexOf(value), lines)}
        ms={MOVE_MS}
      />
    );
  return (
    <GameScreen
      tasks={rows.map(whichMissingTask)}
      boardHeight={() => ROW.height}
      board={numberRow}
      over={digit}
      {...rest}
    />
  );
}

const numberRow = ({ value, task, phase, lit }: Round) => (
  <NumberRow
    row={task.row!}
    missing={value}
    lit={phase === 'count' ? lit : phase === 'done' ? task.row!.length : 0}
  />
);

const DIGIT_SIDE = 74; // larger than the numbers beside it, so it looks like the writing of the child
const DIGIT_REACH = 62; // units from the middle of the gap, so that the ink stays inside its border

/** The writing square of the card. */
export function onCard(cardTop: number, screenHeight: number): Square {
  const height = screenHeight - CARD_BOTTOM - cardTop;
  const { left, top, side } = writingSquare({ width: BOARD.width, height });
  return { left: BOARD.left + left, top: cardTop + top, side };
}

/**
 * Brings the middle of the ink to the middle of a place in the row, counted from 0, wherever it was
 * written on the card. Ink that is too big for the gap gets smaller.
 */
export function inGap(place: number, lines: Point[][]): Square {
  const ink = lines.flat();
  const [xs, ys] = [ink.map(({ x }) => x), ink.map(({ y }) => y)];
  const middle = {
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    y: (Math.min(...ys) + Math.max(...ys)) / 2,
  };
  const fits = (x: number, y: number) => Math.max(Math.abs(x), Math.abs(y)) <= DIGIT_REACH;
  const side = DIGIT_SIDE * scaleToFit(ink, middle, fits);
  const { x, y } = rowCentres[place];
  return {
    left: BOARD.left + ROW.border + x - (middle.x / 100) * side,
    top: BOARD.top + ROW.border + y - (middle.y / 100) * side,
    side,
  };
}
