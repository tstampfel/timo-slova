import type { Glyph, Progress } from '../types';
import { isDone, LETTER_WORLDS, NUMBER_STAGES } from './session';

// The rules are described under "Confetti" in docs/ARCHITECTURE.md.

export type ConfettiSize = 'small' | 'big';

/** What the child has just finished. A Glyph fits as it is. */
export type Finished =
  | Pick<Glyph, 'kind' | 'id'>
  | { kind: 'number'; value: number } // written and counted
  | { kind: 'word' };

/** One size or none, so there are never two at once. `before` is the progress without it. */
export function confettiFor(finished: Finished, before: Progress): ConfettiSize | null {
  switch (finished.kind) {
    case 'word':
      return 'big';
    case 'letter':
      return completes(LETTER_WORLDS, finished.id, (id) => isDone(before, id)) ? 'big' : 'small';
    case 'number':
      return completes(NUMBER_STAGES, finished.value, (value) => before.numbers.includes(value))
        ? 'big'
        : 'small';
    case 'digit':
      return null; // still has to be counted
  }
}

/** True when `item` was the only one of its group that was not done. */
function completes<Id>(groups: Id[][], item: Id, wasDone: (id: Id) => boolean): boolean {
  const group = groups.find((ids) => ids.includes(item)) ?? [];
  const missing = group.filter((id) => !wasDone(id));
  return missing.length === 1 && missing[0] === item;
}
