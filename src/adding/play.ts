// One sum of "Stroj za zbrajanje": the cogs fall into the machine, then the child writes the result,
// digit by digit. The writing and the counting are a round, as in the other games with numbers.
// Pure functions, used as a React reducer.
import { digits } from '../../content/numbers';
import { sumLine } from '../../content/voice-lines';
import { cardBox } from '../canvas/ink';
import { leftOf } from '../count/layout';
import { nextRound, type Round, type RoundEvent, startRound } from '../count/round';
import type { Task } from '../count/tasks';
import { resultOf, type Sum } from '../engine/adding';
import { rightOf } from '../strokes/free';
import type { Glyph, Point } from '../types';
import { WRITING } from './layout';

export type Side = 'first' | 'second'; // the left and the right funnel

export type Play = {
  sum: Sum;
  tapped: Side[]; // in the order of the taps; their cogs fall in this order
  reminded: boolean; // Timo has said once more to tap
  canWrite: boolean; // all cogs are in the machine
  round: Round; // of the digit that is next. Until the child can write, it counts the falling cogs
  before: Point[][]; // the ink of the first digit of two, beside the second one
  missed: boolean;
  helped: boolean; // the answer was shown: from the 2nd miss of a line on there is the dot
};

export type PlayEvent =
  | Exclude<RoundEvent, { type: 'start' }>
  | { type: 'tap'; side: Side }
  | { type: 'remind' } // the child has not tapped for a while
  | { type: 'start'; sum: Sum }; // the next sum

const TAP = 'sum-tap';
const HOW_MANY = 'sum-how-many';

export const CARD_UNITS = cardBox(WRITING);
const EDGE = 4; // units that the first digit stays away from the edge of the card

const lineOf = ({ first, second }: Sum) => sumLine(first, second);

/** The digits of the result: 10 is 1 and 0. */
const glyphsOf = (sum: Sum): Glyph[] =>
  [...String(resultOf(sum))].map((id) => digits.find((digit) => digit.id === id)!);

function taskOf(sum: Sum, place: number): Task {
  return {
    glyph: glyphsOf(sum)[place],
    ask: place === 0 ? HOW_MANY : 'sum-next-digit',
    hint: Array.from({ length: resultOf(sum) }, (_, i) => i + 1),
    praise: lineOf(sum),
  };
}

export function startPlay(sum: Sum): Play {
  const round = { ...startRound(taskOf(sum, 0)), say: [`${lineOf(sum)}-ask`] };
  const nothingYet = { tapped: [], reminded: false, canWrite: false, before: [] };
  return { sum, round, ...nothingYet, missed: false, helped: false };
}

export function nextPlay(play: Play, event: PlayEvent): Play {
  const { tapped, canWrite, round } = play;
  switch (event.type) {
    case 'start':
      return round.phase === 'done' ? startPlay(event.sum) : play;
    case 'tap': {
      if (tapped.includes(event.side)) return play;
      const now = { ...play, tapped: [...tapped, event.side] };
      return round.phase === 'count' ? now : fall(now);
    }
    case 'remind':
      return mayRemind(play) ? { ...play, reminded: true, round: { ...round, say: [TAP] } } : play;
    default:
      if (canWrite) return afterWriting(play, event);
      return event.type === 'counted' && round.phase === 'count' ? afterCog(play) : play;
  }
}

/** Once for each sum, while a funnel waits for its tap and no cog falls. */
export const mayRemind = ({ tapped, reminded, round }: Play) =>
  !reminded && tapped.length < 2 && round.phase !== 'count';

/** The next cog falls. */
function fall(play: Play): Play {
  const { round } = play;
  return { ...play, round: { ...round, phase: 'count', lit: round.lit + 1 } };
}

function afterCog(play: Play): Play {
  const { sum, tapped, round } = play;
  if (round.lit < tapped.reduce((cogs, side) => cogs + sum[side], 0)) return fall(play);
  if (round.lit === resultOf(sum)) {
    return { ...play, canWrite: true, round: startRound(taskOf(sum, 0)) };
  }
  return { ...play, round: { ...round, phase: 'write', say: [] } }; // waits for the other funnel
}

function afterWriting(play: Play, event: Exclude<RoundEvent, { type: 'start' }>): Play {
  const { sum, before } = play;
  const second = before.length > 0;
  const round = nextRound(
    play.round,
    event.type === 'line' && second ? { ...event, card: rightOf(before, event.card) } : event,
  );
  if (round === play.round) return play;
  const now = {
    ...play,
    round,
    missed: play.missed || round.phase === 'count',
    helped: play.helped || round.lesson.missesPerStroke.some((count) => count > 0), // the 1st is not counted
  };
  const next = second ? undefined : glyphsOf(sum)[1];
  if (round.phase !== 'done' || !next) return now;
  return {
    ...now,
    before: leftOf(next, round.glyph, round.lines, CARD_UNITS.left + EDGE),
    round: startRound(taskOf(sum, 1)),
  };
}

/** How many cogs of each funnel are in the machine, with the one that falls now. */
export function cogsIn({ sum, tapped, canWrite, round }: Play): Record<Side, number> {
  let left = canWrite ? resultOf(sum) : round.lit;
  const inside = { first: 0, second: 0 };
  for (const side of tapped) {
    inside[side] = Math.min(left, sum[side]);
    left -= inside[side];
  }
  return inside;
}

/** The voice line that the bubble shows. Timo only says the numbers: the last one is the result. */
export function bubbleLine({ sum, canWrite, round: { phase, say } }: Play): string {
  if (!canWrite) return `${lineOf(sum)}-ask`;
  return phase === 'count' || say.length === 0 ? HOW_MANY : say[0];
}
