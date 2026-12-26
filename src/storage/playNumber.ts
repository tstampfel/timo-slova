import { hasFullBox } from '../engine/tens';
import type * as CurrentProgress from './currentProgress';

type App = Pick<typeof CurrentProgress, 'keepNumberDates' | 'finishGlyph' | 'finishNumber'>;

/** For tests: one lesson of a number without misses, saved in the order of NumberLessonScreen. */
export async function playNumber(app: App, value: number, now: () => Date) {
  if (hasFullBox(value)) await app.keepNumberDates();
  for (const id of String(value)) await app.finishGlyph(id, [0], now());
  await app.finishNumber(value, now());
}
