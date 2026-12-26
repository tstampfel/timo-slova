// One stop of "Autobus": the bus comes, Timo says who gets in or out, they do, then the child writes
// how many are in the bus now. After the last stop it drives to the sea. Pure functions, used as a
// React reducer.
import { busLine, sumLine, takingLine } from '../../content/voice-lines';
import {
  nextWriting,
  type Question,
  startWriting,
  type WritingEvent,
  type Written,
} from '../count/result';
import { afterStop, type Stop } from '../engine/bus';

export type Play = Written & {
  stop: Stop;
  stage: 'drive' | 'say' | 'walk' | 'write' | 'toSea' | 'sea';
  walked: number; // how many have got in or out
  reminded: boolean; // Timo has asked once more
};

export type PlayEvent =
  | WritingEvent
  | { type: 'over' } // the stage is over: the bus is there, all is said, or one has got in or out
  | { type: 'remind' } // the child has not written for a while
  | { type: 'start'; stop: Stop }; // the next one

const HOW_MANY = 'bus-how-many';

const questionOf = (stop: Stop): Question => {
  const { before, change } = stop;
  const praise = change > 0 ? sumLine(before, change) : takingLine(before, -change);
  return { result: afterStop(stop), ask: HOW_MANY, praise };
};

export function startPlay(stop: Stop): Play {
  const written = startWriting(questionOf(stop));
  const round = { ...written.round, say: [] };
  return { stop, ...written, round, stage: 'drive', walked: 0, reminded: false };
}

export function nextPlay(play: Play, event: PlayEvent): Play {
  const { stop, stage, round } = play;
  switch (event.type) {
    case 'start':
      return round.phase === 'done' ? startPlay(event.stop) : play;
    case 'remind':
      return mayRemind(play)
        ? { ...play, reminded: true, round: { ...round, say: [HOW_MANY] } }
        : play;
    case 'over':
      return afterStage(play);
    default:
      return stage === 'write' ? nextWriting(play, questionOf(stop), event) : play;
  }
}

function afterStage(play: Play): Play {
  const { stop, stage, walked, round } = play;
  const go = (next: Play['stage'], say: string[]): Play => ({
    ...play,
    stage: next,
    round: { ...round, say },
  });
  switch (stage) {
    case 'drive':
      return go('say', [busLine(stop.change)]);
    case 'say':
      return go('walk', []);
    case 'walk': {
      const now = { ...play, walked: walked + 1 };
      if (now.walked < Math.abs(stop.change)) return now;
      return { ...now, stage: 'write', ...startWriting(questionOf(stop)) };
    }
    case 'write': // only after the last stop: see BusScreen
      return round.phase === 'done' ? go('toSea', []) : play;
    case 'toSea':
      return go('sea', ['bravo']);
    case 'sea':
      return play;
  }
}

/** Once for each stop, while nothing is written yet. */
export const mayRemind = ({ stage, reminded, missed, before, round }: Play) =>
  stage === 'write' &&
  !reminded &&
  !missed &&
  before.length === 0 &&
  round.phase === 'write' &&
  round.lines.length === 0;

/** How many sit in the bus. The one that is getting in or out does not. */
export function inside({ stop: { before, change }, stage, walked }: Play): number {
  if (change > 0) return before + walked;
  return before - walked - (stage === 'walk' ? 1 : 0);
}

export type Outside = {
  passenger: number; // counted from 0, as the seats
  place: number; // where it stands at the stop
  walks: boolean; // it is getting in or out
};

/** Who stands at the stop or is on the way. The last ones get out, so the others keep their seats. */
export function outside({
  stop: { before, change },
  stage,
  walked,
}: Pick<Play, 'stop' | 'stage' | 'walked'>): Outside[] {
  return Array.from({ length: Math.abs(change) }, (_, place) => ({
    passenger: change > 0 ? before + place : before - 1 - place,
    place,
    walks: stage === 'walk' && place === walked,
  })).filter(({ place, walks }) => walks || (change > 0 ? place >= walked : place < walked));
}

/** How many glow, from the first one: the counted ones, and after a miss all until it is right. */
export function glowing({ stop, missed, round: { phase, lit } }: Play): number {
  if (phase === 'count') return lit;
  return missed && phase !== 'done' ? afterStop(stop) : 0;
}

/** The voice line that the bubble shows. While the bus drives there is none. */
export function bubbleLine({ stop, stage, round: { phase, say } }: Play): string | undefined {
  if (stage === 'drive' || stage === 'toSea') return undefined;
  if (stage === 'say' || stage === 'walk') return busLine(stop.change);
  return phase === 'count' || say.length === 0 ? HOW_MANY : say[0];
}
