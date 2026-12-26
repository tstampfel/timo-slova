// One round of "Miš i sir": Timo counts the cheese, the mouse takes some of it, then the child writes
// how many pieces are left. Pure functions, used as a React reducer.
import { eatenLine, takingLine } from '../../content/voice-lines';
import {
  nextWriting,
  type Question,
  startWriting,
  upTo,
  type WritingEvent,
  type Written,
} from '../count/result';
import { leftOver, type Taking } from '../engine/taking';

/** Until the child can write, the round counts all the cheese. */
export type Play = Written & {
  taking: Taking;
  tapped: boolean;
  reminded: boolean; // Timo has said once more to tap
  taken: number; // pieces that the mouse has taken so far
  canWrite: boolean; // the mouse has left the table
};

export type PlayEvent =
  | WritingEvent
  | { type: 'tap' } // on the table
  | { type: 'remind' } // the child has not tapped for a while
  | { type: 'arrived' } // the mouse is at its next piece, or beside the table again
  | { type: 'start'; taking: Taking }; // the next round

const TAP = 'cheese-tap';

const questionOf = (taking: Taking): Question => ({
  result: leftOver(taking),
  ask: eatenLine(taking.eaten),
  praise: takingLine(taking.all, taking.eaten),
});

export function startPlay(taking: Taking): Play {
  const written = startWriting(questionOf(taking));
  const round = { ...written.round, counted: upTo(taking.all), say: [TAP] };
  return { taking, ...written, round, tapped: false, reminded: false, taken: 0, canWrite: false };
}

export function nextPlay(play: Play, event: PlayEvent): Play {
  const { taking, tapped, taken, canWrite, round } = play;
  switch (event.type) {
    case 'start':
      return round.phase === 'done' ? startPlay(event.taking) : play;
    case 'tap':
      return tapped ? play : { ...play, tapped: true, round: { ...round, phase: 'count', lit: 1 } };
    case 'remind':
      return mayRemind(play) ? { ...play, reminded: true, round: { ...round, say: [TAP] } } : play;
    case 'arrived':
      if (!isEating(play)) return play;
      if (taken < taking.eaten) return { ...play, taken: taken + 1 };
      return { ...play, canWrite: true, ...startWriting(questionOf(taking)) };
    default:
      if (canWrite) return nextWriting(play, questionOf(taking), event);
      return event.type === 'counted' && round.phase === 'count' ? afterPiece(play) : play;
  }
}

function afterPiece(play: Play): Play {
  const { taking, round } = play;
  if (round.lit < taking.all) return { ...play, round: { ...round, lit: round.lit + 1 } };
  return { ...play, round: { ...round, phase: 'write', say: [] } }; // now the mouse comes
}

/** Once for each round, while the cheese waits for its tap. */
export const mayRemind = ({ tapped, reminded }: Play) => !tapped && !reminded;

/** The cheese is counted, and the mouse is on its way until the child can write. */
export const isEating = ({ tapped, canWrite, round }: Play) =>
  tapped && !canWrite && round.phase !== 'count';

/** How many pieces glow, from the first one: the counted ones, and after a miss all that are left. */
export function glowing({ taking, missed, round: { phase, lit } }: Play): number {
  if (phase === 'count') return lit;
  return missed && phase !== 'done' ? leftOver(taking) : 0;
}

/** The voice line that the bubble shows. While the mouse eats there is none. */
export function bubbleLine(play: Play): string | undefined {
  const { taking, canWrite, round } = play;
  if (!canWrite) return isEating(play) ? undefined : TAP;
  return round.phase === 'count' || round.say.length === 0 ? eatenLine(taking.eaten) : round.say[0];
}
