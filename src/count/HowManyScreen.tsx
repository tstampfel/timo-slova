import type { ComponentProps } from 'react';

import { pegCount } from '../engine/counting';
import { GameScreen } from './GameScreen';
import { Pegboard } from './Pegboard';
import type { Round } from './round';
import { howManyTask, type Task, valueOf } from './tasks';

type Props = Pick<ComponentProps<typeof GameScreen>, 'onDone' | 'onAgain' | 'onLeave'> & {
  rounds: number[]; // all different
};

/** The rounds of "Koliko ih je?": cogs on the board. */
export function HowManyScreen({ rounds, ...rest }: Props) {
  return <GameScreen tasks={rounds.map(howManyTask)} board={board} {...rest} />;
}

const height = (task: Task) => (pegCount(valueOf(task)) > 5 ? 244 : 164);

const pegboard = ({ task, phase, lit }: Round) => (
  <Pegboard
    value={valueOf(task)}
    height={height(task)}
    cogs={PEGS.slice(0, valueOf(task))}
    lit={phase === 'count' ? lit : undefined}
    onTap={ignoreTap}
  />
);

const PEGS = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const ignoreTap = () => {}; // the cogs are only there to be counted

const board = { height, draw: pegboard };
