import type { MissingRow } from '../engine/whichMissing';

/** What a round asks for, and which numbers Timo says aloud in it. */
export type Task = {
  value: number; // the digit to write
  ask: string; // voice line ID
  hint: number[]; // after a miss
  row?: number[]; // the written digit moves into this row, and Timo reads it before he praises
};

/** "Koliko ih je?": Timo counts the cogs. */
export function howManyTask(value: number): Task {
  return { value, ask: 'how-many', hint: Array.from({ length: value }, (_, i) => i + 1) };
}

/** "Koji nedostaje?": Timo reads the row up to the gap and stops. */
export function whichMissingTask({ row, missing }: MissingRow): Task {
  return { value: missing, ask: 'which-missing', hint: row.slice(0, row.indexOf(missing)), row };
}
