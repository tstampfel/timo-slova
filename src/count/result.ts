// The answer that the child writes in "Stroj za zbrajanje", "Miš i sir" and "Autobus", digit by digit
// on one card. The writing and the counting are a round, as in the other games with numbers. Pure functions.
import { digits } from '../../content/numbers';
import { cardBox } from '../canvas/ink';
import { rightOf } from '../strokes/free';
import type { Glyph, Point } from '../types';
import { leftOf, RESULT_CARD } from './layout';
import { nextRound, type Round, type RoundEvent, startRound } from './round';
import type { Task } from './tasks';

/** `ask` and `praise` are voice line IDs. */
export type Question = {
  result: number;
  ask: string;
  praise: string;
  hint?: number[]; // the numbers Timo says after a miss; without it he counts up to the result
  row?: number[]; // the whole written number moves into this row: see Task
};

export type Written = {
  round: Round; // of the digit that is next
  before: Point[][]; // the ink of the first digit of two, beside the second one
  missed: boolean;
  helped: boolean; // the answer was shown: from the 2nd miss of a line on there is the dot
};

export type WritingEvent = Exclude<RoundEvent, { type: 'start' }>;

export const CARD_UNITS = cardBox(RESULT_CARD);
const EDGE = 4; // units that the first digit stays away from the edge of the card

export const upTo = (last: number) => Array.from({ length: last }, (_, i) => i + 1);

/** The digits of the result: 10 is 1 and 0. */
const glyphsOf = (result: number): Glyph[] =>
  [...String(result)].map((id) => digits.find((digit) => digit.id === id)!);

function taskOf(question: Question, place: number): Task {
  const { result, ask, praise, hint = upTo(result), row } = question;
  const glyphs = glyphsOf(result);
  return {
    glyph: glyphs[place],
    ask: place === 0 ? ask : 'sum-next-digit',
    hint,
    row: place === glyphs.length - 1 ? row : undefined,
    praise,
  };
}

export function startWriting(question: Question): Written {
  return { round: startRound(taskOf(question, 0)), before: [], missed: false, helped: false };
}

/** The same object if nothing has changed. */
export function nextWriting<T extends Written>(now: T, question: Question, event: WritingEvent): T {
  const { before } = now;
  const second = before.length > 0;
  const round = nextRound(
    now.round,
    event.type === 'line' && second ? { ...event, card: rightOf(before, event.card) } : event,
  );
  if (round === now.round) return now;
  const written = {
    ...now,
    round,
    missed: now.missed || round.phase === 'count',
    helped: now.helped || round.lesson.missesPerStroke.some((count) => count > 0), // the 1st is not counted
  };
  const next = second ? undefined : glyphsOf(question.result)[1];
  if (round.phase !== 'done' || !next) return written;
  return {
    ...written,
    before: leftOf(next, round.glyph, round.lines, CARD_UNITS.left + EDGE),
    round: startRound(taskOf(question, 1)),
  };
}
