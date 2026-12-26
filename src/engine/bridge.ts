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

/** One game. Give it to `nextBridge` for the next one. */
export type Bridge = {
  glyphs: string[]; // in the order of writing
  next: number; // where the next game goes on in the list
};

/**
 * The next game: five from the list of all finished glyphs, hard ones first, then the ones seen
 * longest ago. The list goes round: it goes on after the game `before`, and begins at the front
 * without one. The five are mixed, but one that is not hard comes first, and never the glyph that
 * was the last one before.
 */
export function nextBridge(
  section: Section,
  progress: Progress,
  before?: Bridge,
  random = Math.random,
): Bridge {
  const list = finishedGlyphs(section, progress)
    .map((id) => ({ id, ...history(progress, [id]) }))
    .sort((a, b) => Number(b.hard) - Number(a.hard) || a.lastSeen - b.lastSeen);
  const from = before?.next ?? 0;
  const count = Math.min(PLANKS, list.length);
  const five = Array.from({ length: count }, (_, i) => list[(from + i) % list.length]);

  const mixed: typeof five = [];
  while (five.length > 0) mixed.push(...five.splice(Math.floor(random() * five.length), 1));
  const last = before?.glyphs.at(-1);
  const rank = ({ id, hard }: (typeof mixed)[number]) => (id === last ? 2 : hard ? 1 : 0);
  const [first] = [...mixed].sort((a, b) => rank(a) - rank(b)); // the sort is stable
  const order = [first, ...mixed.filter((one) => one !== first)];
  return { glyphs: order.map(({ id }) => id), next: (from + count) % list.length };
}
