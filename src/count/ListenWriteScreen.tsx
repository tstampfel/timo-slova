import type { ComponentProps } from 'react';

import type { Glyph } from '../types';
import { GameScreen } from './GameScreen';
import { listenWriteTask } from './tasks';

type Props = Pick<ComponentProps<typeof GameScreen>, 'onDone' | 'onNext' | 'onHome'> & {
  rounds: Glyph[]; // all different
};

/** The rounds of "Slušaj i napiši": no board, only the sound and the card. */
export function ListenWriteScreen({ rounds, ...rest }: Props) {
  return <GameScreen tasks={rounds.map(listenWriteTask)} homeLabel="Natrag na slova" {...rest} />;
}
