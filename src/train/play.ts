// One train of "Vlak do 20": it comes, the child writes the missing number digit by digit, Timo reads
// the wagons, and the train drives on. Pure functions, used as a React reducer.
import {
  nextWriting,
  type Question,
  startWriting,
  type WritingEvent,
  type Written,
} from '../count/result';
import type { Train } from '../engine/numberTrain';

export type Play = Written & {
  train: Train;
  stage: 'comes' | 'stands' | 'leaves' | 'gone'; // the child writes while it stands
  reminded: boolean; // Timo has asked once more
};

export type PlayEvent =
  | WritingEvent // 'again' is a tap on the speaker
  | { type: 'remind' } // the child has not written for a while
  | { type: 'leave' } // Timo has read the wagons, or the child taps the train before that
  | { type: 'rolled' } // the train has come, or is out of sight
  | { type: 'start'; train: Train }; // the next train

const ASK = 'train-ask';
const WHISTLE = 'train-whistle';

/** After a miss Timo reads the wagons up to the gap. With the gap in front he reads the others. */
function questionOf({ row, missing }: Train): Question {
  const gap = row.indexOf(missing);
  return {
    result: missing,
    ask: ASK,
    praise: `how-many-${missing}`,
    hint: gap === 0 ? row.slice(1) : row.slice(0, gap),
    row,
  };
}

export function startPlay(train: Train): Play {
  return { train, ...startWriting(questionOf(train)), stage: 'comes', reminded: false };
}

export function nextPlay(play: Play, event: PlayEvent): Play {
  const { train, stage, round } = play;
  switch (event.type) {
    case 'start':
      return stage === 'gone' ? startPlay(event.train) : play;
    case 'rolled':
      if (stage === 'comes') return { ...play, stage: 'stands' };
      return stage === 'leaves' ? { ...play, stage: 'gone', round: { ...round, say: [] } } : play;
    case 'remind':
      return mayRemind(play) ? { ...ask(play), reminded: true } : play;
    case 'again':
      return stage === 'stands' && round.phase === 'write' ? ask(play) : play;
    case 'leave':
      if (!mayLeave(play)) return play;
      return { ...play, stage: 'leaves', round: { ...round, phase: 'done', say: [WHISTLE] } };
    default:
      return stage === 'stands' ? nextWriting(play, questionOf(train), event) : play;
  }
}

const ask = (play: Play): Play => ({ ...play, round: { ...play.round, say: [ASK] } });

/** Once for each train, while nothing is written yet. */
export const mayRemind = ({ stage, reminded, before, round }: Play) =>
  stage === 'stands' &&
  !reminded &&
  round.phase === 'write' &&
  before.length === 0 &&
  round.lines.length === 0 &&
  round.lesson.misses === 0;

/** The written number is in its wagon, and the train still stands there. */
export const mayLeave = ({ stage, round: { inRow, phase } }: Play) =>
  stage === 'stands' && inRow && phase !== 'move';

/** The numbers whose wagons light up: those that Timo has read, and in the end all of them. */
export function litNumbers({ train, round: { phase, counted, lit } }: Play): number[] {
  if (phase === 'count') return counted.slice(0, lit);
  return phase === 'done' ? train.row : [];
}

/** The voice line that the bubble shows. There is none while Timo reads the whole train. */
export function bubbleLine({ stage, round: { phase, inRow, say } }: Play): string | undefined {
  if (stage === 'gone' || (inRow && phase !== 'done')) return undefined;
  return phase === 'count' || say.length === 0 ? ASK : say[0];
}
