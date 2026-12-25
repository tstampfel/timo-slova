import type { ComponentProps } from 'react';
import { useWindowDimensions } from 'react-native';

import { writingSquare } from '../canvas/ink';
import type { MissingRow } from '../engine/whichMissing';
import { BOARD, CARD_BOTTOM, GameScreen } from './GameScreen';
import { pegCentres } from './layout';
import { MovingDigit, type Square } from './MovingDigit';
import { NumberRow, ROW_HEIGHT } from './NumberRow';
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
        to={inGap(task.row!.indexOf(value))}
        ms={MOVE_MS}
      />
    );
  return (
    <GameScreen
      tasks={rows.map(whichMissingTask)}
      boardHeight={() => ROW_HEIGHT}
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

const DIGIT_SIDE = 74; // in the row, as high as the numbers beside it

/** The writing square of the card. */
export function onCard(cardTop: number, screenHeight: number): Square {
  const height = screenHeight - CARD_BOTTOM - cardTop;
  const { left, top, side } = writingSquare({ width: BOARD.width, height });
  return { left: BOARD.left + left, top: cardTop + top, side };
}

/** In the middle of a place in the row, counted from 0. */
export function inGap(place: number): Square {
  const { x, y } = pegCentres(5, { width: BOARD.width - 12, height: ROW_HEIGHT - 12 })[place];
  const corner = 6 - DIGIT_SIDE / 2; // 6 is the border of the board
  return { left: BOARD.left + corner + x, top: BOARD.top + corner + y, side: DIGIT_SIDE };
}
