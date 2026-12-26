import type { Task } from '../count/tasks';
import type { Glyph } from '../types';

/** "Most za Timu": Timo says a letter or number. */
export function bridgeTask(glyph: Glyph): Task {
  const ask = glyph.kind === 'letter' ? 'bridge-letter' : 'bridge-number';
  return { glyph, ask, sound: glyph.sound, inSight: true, hint: [], praise: 'bravo' };
}
