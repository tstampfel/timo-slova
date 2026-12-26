import { useEffect, useState } from 'react';

import { sayAll, stop } from '../voice';
import { afterSpeech } from '../voice/afterSpeech';
import { useAway } from '../voice/useAway';

/** How long the door takes to open, before something comes out. */
export const OPEN_MS = 1000;

/** `out`: something has come out, and Timo says what it is. `over`: he has said it. */
export type Stage = 'closed' | 'opens' | 'out' | 'over';

/**
 * The end of a game, while `open`: the door opens, then Timo says `lines`. Keep `lines` the same
 * between renders: a new list is a new game. After the background the current stage starts again.
 */
export function useOpening(lines: string[], open: boolean): Stage {
  const [now, setNow] = useState<{ lines: string[]; stage: Stage }>({ lines, stage: 'opens' });
  const stage = !open ? 'closed' : now.lines === lines ? now.stage : 'opens';
  const away = useAway();

  useEffect(() => {
    if (away) return;
    if (stage === 'opens') {
      const opened = setTimeout(() => setNow({ lines, stage: 'out' }), OPEN_MS);
      return () => clearTimeout(opened);
    }
    if (stage === 'out') {
      const cancel = afterSpeech(sayAll(lines), () => setNow({ lines, stage: 'over' }));
      return () => {
        cancel();
        stop();
      };
    }
  }, [lines, stage, away]);

  return stage;
}
