import { digits } from '../../content/numbers';
import type { MissingRow } from '../engine/whichMissing';
import { wordLine } from '../lesson/scene';
import type { Glyph } from '../types';

/** What a round asks for, and what Timo says in it. */
export type Task = {
  glyph: Glyph; // the digit or letter to write
  ask: string; // voice line ID
  sound?: string; // voice line ID, said after `ask`; a tap on Timo says it again
  inSight?: true; // the child sees the glyph, so may write while Timo still asks
  hint: number[]; // the numbers he says after a miss
  row?: number[]; // the written digit moves into this row, and Timo reads it before he praises
  praise: string; // voice line ID
};

/** "Koliko ih je?": Timo counts the cogs. */
export function howManyTask(value: number): Task {
  const hint = Array.from({ length: value }, (_, i) => i + 1);
  return { ...digitTask(value), ask: 'how-many', hint };
}

/** "Koji nedostaje?": Timo reads the row up to the gap and stops. */
export function whichMissingTask({ row, missing }: MissingRow): Task {
  const hint = row.slice(0, row.indexOf(missing));
  return { ...digitTask(missing), ask: 'which-missing', hint, row };
}

/** "Slušaj i napiši": Timo says the sound of a letter. */
export function listenWriteTask(glyph: Glyph): Task {
  const praise = wordLine(glyph.words[0]); // "O kao OKO!", as at the end of its lesson
  return { glyph, ask: 'listen-write', sound: glyph.sound, hint: [], praise };
}

function digitTask(value: number) {
  const glyph = digits.find(({ id }) => id === String(value))!;
  return { glyph, praise: `how-many-${value}` };
}

/** The number to write, in the games with numbers. */
export const valueOf = ({ glyph }: Pick<Task, 'glyph'>) => Number(glyph.id);
