// One sum of "Stroj za zbrajanje": the cogs fall into the machine, then the child writes the result,
// digit by digit. The writing and the counting are a round, as in the other games with numbers.
// Pure functions, used as a React reducer.
import { sumLine } from '../../content/voice-lines';
import {
  nextWriting,
  type Question,
  startWriting,
  type WritingEvent,
  type Written,
} from '../count/result';
import { resultOf, type Sum } from '../engine/adding';

export { CARD_UNITS } from '../count/result';

export type Side = 'first' | 'second'; // the left and the right funnel

/** Until the child can write, the round counts the falling cogs. */
export type Play = Written & {
  sum: Sum;
  tapped: Side[]; // in the order of the taps; their cogs fall in this order
  reminded: boolean; // Timo has said once more to tap
  canWrite: boolean; // all cogs are in the machine
};

export type PlayEvent =
  | WritingEvent
  | { type: 'tap'; side: Side }
  | { type: 'remind' } // the child has not tapped for a while
  | { type: 'start'; sum: Sum }; // the next sum

const TAP = 'sum-tap';
const HOW_MANY = 'sum-how-many';

const lineOf = ({ first, second }: Sum) => sumLine(first, second);

const questionOf = (sum: Sum): Question => ({
  result: resultOf(sum),
  ask: HOW_MANY,
  praise: lineOf(sum),
});

export function startPlay(sum: Sum): Play {
  const written = startWriting(questionOf(sum));
  const round = { ...written.round, say: [`${lineOf(sum)}-ask`] };
  return { sum, ...written, round, tapped: [], reminded: false, canWrite: false };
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
      if (canWrite) return nextWriting(play, questionOf(play.sum), event);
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
    return { ...play, canWrite: true, ...startWriting(questionOf(sum)) };
  }
  return { ...play, round: { ...round, phase: 'write', say: [] } }; // waits for the other funnel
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
