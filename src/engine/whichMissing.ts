import type { Progress } from '../types';
import { NUMBER_STAGES } from './session';

// The rules of the game "Koji nedostaje?" are described under "Numbers" in docs/ARCHITECTURE.md.

const DIGITS = NUMBER_STAGES.slice(0, 2).flat(); // the rows hold no 10
const ROW_LENGTH = 5;
const GAPS = [1, 2, 3]; // the places in the middle of a row

export type MissingRow = { row: number[]; missing: number };

export function whichMissingOpen({ numbers }: Progress): boolean {
  return DIGITS.every((value) => numbers.includes(value));
}

/** The rows of one game: each has its gap in another place, and another number is missing. */
export function pickRows(random = Math.random): MissingRow[] {
  const take = <T>(from: T[]) => from.splice(Math.floor(random() * from.length), 1)[0];
  const places = [...GAPS];
  const rows: MissingRow[] = [];
  while (places.length > 0) {
    const gap = take(places);
    const starts = Array.from({ length: DIGITS.length - ROW_LENGTH + 1 }, (_, first) => first);
    const first = take(starts.filter((start) => rows.every((r) => r.missing !== start + gap)));
    const row = Array.from({ length: ROW_LENGTH }, (_, i) => first + i);
    rows.push({ row, missing: row[gap] });
  }
  return rows;
}
