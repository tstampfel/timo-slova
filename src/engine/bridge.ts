import type { Progress } from '../types';
import { history, isDone, LETTER_ORDER, NUMBER_STAGES } from './session';

// The rules of the game "Most za Timu" are described under "Learning loop" in docs/ARCHITECTURE.md.

const PLANKS = 5; // and it opens with as many finished ones
const DIGITS = NUMBER_STAGES.flat().filter((value) => value < 10); // 10 needs two digits on the card

type Section = 'letters' | 'numbers';

/** The IDs of the finished letters or digits. */
function finishedGlyphs(section: Section, progress: Progress): string[] {
  if (section === 'letters') return LETTER_ORDER.filter((id) => isDone(progress, id));
  return DIGITS.filter((value) => progress.numbers.includes(value)).map(String);
}

export function bridgeOpen(section: Section, progress: Progress): boolean {
  return finishedGlyphs(section, progress).length >= PLANKS;
}

/** The glyphs of one game, all different: hard ones first, then the ones seen longest ago. */
export function pickPlanks(section: Section, progress: Progress): string[] {
  return finishedGlyphs(section, progress)
    .map((id) => ({ id, ...history(progress, [id]) }))
    .sort((a, b) => Number(b.hard) - Number(a.hard) || a.lastSeen - b.lastSeen)
    .slice(0, PLANKS)
    .map(({ id }) => id);
}
