// One round of a game in which the child writes a digit or a letter. Joins the stroke checker and
// the lesson engine with the moments when Timo counts, reads or draws. Pure functions, used as a
// React reducer.
import { next, startLesson, strokesDone } from '../engine/lesson';
import {
  FREE_START,
  hasHelp,
  inkOf,
  placeOfHelp,
  placesAfterHelp,
  TOLERANCE,
} from '../lesson/scene';
import { type Box, CARD, checkFree, type Place, placeStroke } from '../strokes/free';
import { pathToPoints } from '../strokes/path';
import type { Glyph, LessonState, Point } from '../types';
import type { Task } from './tasks';

export type Round = {
  task: Task;
  glyph: Glyph;
  lesson: LessonState; // only the last lesson step, alone
  shown: LessonState; // what the card shows: behind `lesson` until they have drawn together
  lines: Point[][]; // accepted strokes
  places: Place[]; // where the glyph may be, the last good stroke at the first
  card: Box; // the card of the last line
  offCard: boolean; // the last line was good, but did not fit on the card
  phase: 'write' | 'count' | Drawing | 'move' | 'done';
  counted: number[]; // the numbers that Timo says in the count phase
  lit: number; // how many of them he has said, with the one he is saying
  afterCount: 'write' | Drawing | 'done';
  inRow: boolean; // the written digit has left the card for its row
  say: string[]; // a new array is a new list to say; the numbers of the count phase are not in it
};
type Drawing = 'replay' | 'together'; // Timo draws the current stroke

export type RoundEvent =
  | { type: 'line'; line: Point[]; card?: Box } // the child has drawn a line; on a card, in units
  | { type: 'again' } // the child wants to hear the sound again
  | { type: 'counted' } // Timo has said the last lit number
  | { type: 'moved' } // the written digit is in its row
  | { type: 'shown' } // Timo has drawn, and the line he said with it is over
  | { type: 'start'; task: Task }; // the next round

export function startRound(task: Task): Round {
  const { glyph, ask, sound, hint } = task;
  const lesson = startLesson(glyph, 'alone');
  return {
    ...{ task, glyph, lesson, shown: lesson, lines: [], inRow: false },
    ...{ ...FREE_START, phase: 'write', counted: hint, lit: 0, afterCount: 'write' },
    say: sound ? [ask, sound] : [ask],
  };
}

export function nextRound(round: Round, event: RoundEvent): Round {
  const { phase, lit, counted } = round;
  switch (event.type) {
    case 'line':
      return phase === 'write' ? afterLine(round, event.line, event.card) : round;
    case 'again': {
      const { sound } = round.task;
      return phase === 'write' && sound ? { ...round, say: [sound] } : round;
    }
    case 'counted':
      if (phase !== 'count') return round;
      return lit < counted.length ? { ...round, lit: lit + 1 } : afterCounting(round);
    case 'moved':
      if (phase !== 'move') return round;
      return { ...round, phase: 'count', counted: round.task.row!, lit: 1, afterCount: 'done' };
    case 'shown':
      if (phase === 'replay') return tryAgain(round);
      return phase === 'together' ? afterTogether(round) : round;
    case 'start':
      return phase === 'done' ? startRound(event.task) : round;
  }
}

function afterLine(round: Round, line: Point[], card = CARD): Round {
  const { glyph, lesson } = round;
  const { result, places, covered, ignored } = checkFree(
    line,
    glyph.strokes,
    lesson.stroke,
    round.places,
    TOLERANCE,
    card,
    hasHelp(lesson),
  );
  if (ignored === 'tap') return round;
  const offCard = ignored === 'offCard';
  const now = { ...round, card, offCard };
  // Only the first of them in a row is no miss, so that the help comes in the end.
  if (offCard && !round.offCard) return { ...now, say: ['help-shape'] };
  if (result.ok) {
    const { state, reaction } = strokesDone(lesson, covered);
    const say = reaction.say ?? [];
    return accept({ ...now, places, lesson: state, say }, inkOf(line, covered));
  }
  const { state, reaction } = next(lesson, { type: 'STROKE', result });
  const { drawTogether, replayStroke } = reaction;
  const missed: Round = {
    ...now,
    lesson: state,
    shown: drawTogether ? round.shown : state,
    phase: 'count',
    lit: 1,
    afterCount: drawTogether ? 'together' : replayStroke ? 'replay' : 'write',
  };
  return round.counted.length > 0 ? missed : afterCounting(missed); // a letter has nothing to count
}

function afterCounting(round: Round): Round {
  const { afterCount } = round;
  if (afterCount === 'write') return tryAgain(round);
  if (afterCount === 'done') return praise(round);
  return { ...round, phase: afterCount, say: afterCount === 'together' ? ['help-together'] : [] };
}

function tryAgain(round: Round): Round {
  // The dot is there from the second miss on.
  return { ...round, phase: 'write', say: [round.lesson.misses > 1 ? 'help-start' : 'help-shape'] };
}

/** The stroke they drew together counts as written. The engine has already moved on. */
function afterTogether(round: Round): Round {
  const { glyph, lesson, shown } = round;
  const last = lesson.stroke === glyph.strokes.length - 1;
  // The next line, if there is one, is written alone again.
  const say = [last ? 'one-more' : 'your-turn'];
  return accept({ ...round, places: placesAfterHelp(round), say }, [
    pathToPoints(placeStroke(glyph.strokes[shown.stroke], placeOfHelp(round)).path),
  ]);
}

function accept(round: Round, ink: Point[][]): Round {
  const { task, lesson } = round;
  const accepted = { ...round, lines: [...round.lines, ...ink], shown: lesson };
  if (!lesson.done) return { ...accepted, phase: 'write' };
  return task.row ? { ...accepted, phase: 'move', inRow: true, say: [] } : praise(accepted);
}

function praise(round: Round): Round {
  return { ...round, phase: 'done', say: [round.task.praise] };
}
