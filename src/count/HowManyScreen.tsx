import type { ComponentProps } from 'react';

import { pegCount } from '../engine/counting';
import { GameScreen } from './GameScreen';
import { Pegboard } from './Pegboard';
import type { Round } from './round';
import { howManyTask } from './tasks';

type Props = Pick<ComponentProps<typeof GameScreen>, 'onDone' | 'onNext' | 'onHome'> & {
  rounds: number[]; // all different
};

/** The rounds of "Koliko ih je?": cogs on the board. */
export function HowManyScreen({ rounds, ...rest }: Props) {
  return (
    <GameScreen tasks={rounds.map(howManyTask)} boardHeight={boardHeight} board={board} {...rest} />
  );
}

const boardHeight = (value: number) => (pegCount(value) > 5 ? 244 : 164);

const board = ({ value, phase, lit }: Round) => (
  <Pegboard
    value={value}
    height={boardHeight(value)}
    cogs={PEGS.slice(0, value)}
    lit={phase === 'count' ? lit : undefined}
    onTap={ignoreTap}
  />
);

const PEGS = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const ignoreTap = () => {}; // the cogs are only there to be counted
