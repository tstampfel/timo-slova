// One round of a game in which the child writes a digit or a letter. Joins the stroke checker and
// the lesson engine with the moments when Timo counts, reads or draws. Pure functions, used as a
// React reducer.
import { next, startLesson } from '../engine/lesson';
import { TOLERANCE } from '../lesson/scene';
import { checkFree, HOME, type Place, placeStroke } from '../strokes/free';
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
  phase: 'write' | 'count' | Drawing | 'move' | 'done';
  counted: number[]; // the numbers that Timo says in the count phase
  lit: number; // how many of them he has said, with the one he is saying
  afterCount: 'write' | Drawing | 'done';
  inRow: boolean; // the written digit has left the card for its row
  helped: boolean; // the dot and the arrow stay until the glyph is written
  say: string[]; // a new array is a new list to say; the numbers of the count phase are not in it
};
type Drawing = 'replay' | 'together'; // Timo draws the current stroke

export type RoundEvent =
  | { type: 'line'; line: Point[] } // the child has drawn a line
  | { type: 'again' } // the child wants to hear the sound again
  | { type: 'counted' } // Timo has said the last lit number
  | { type: 'moved' } // the written digit is in its row
  | { type: 'shown' } // Timo has drawn, and the line he said with it is over
  | { type: 'start'; task: Task }; // the next round

export function startRound(task: Task): Round {
  const { glyph, ask, sound, hint } = task;
  const lesson = startLesson(glyph, 'alone');
  return {
    ...{ task, glyph, lesson, shown: lesson, lines: [], helped: false, inRow: false },
    ...{ places: [HOME], phase: 'write', counted: hint, lit: 0, afterCount: 'write' },
    say: sound ? [ask, sound] : [ask],
  };
}

export function nextRound(round: Round, event: RoundEvent): Round {
  const { phase, lit, counted } = round;
  switch (event.type) {
    case 'line':
      return phase === 'write' ? afterLine(round, event.line) : round;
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

function afterLine(round: Round, line: Point[]): Round {
  const { glyph, lesson } = round;
  const { result, places } = checkFree(line, glyph.strokes, lesson.stroke, round.places, TOLERANCE);
  const { state, reaction } = next(lesson, { type: 'STROKE', result });
  if (result.ok) return accept({ ...round, places, lesson: state, say: reaction.say ?? [] }, line);

  const { drawTogether, replayStroke } = reaction;
  const missed: Round = {
    ...round,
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
  return { ...round, phase: 'write', helped: true, say: ['help-start'] };
}

/** The stroke they drew together counts as written. The engine has already moved on. */
function afterTogether(round: Round): Round {
  const { glyph, lesson, shown, places } = round;
  const last = lesson.stroke === glyph.strokes.length - 1;
  // The next line, if there is one, is written alone again.
  return accept(
    { ...round, helped: true, say: [last ? 'one-more' : 'your-turn'] },
    pathToPoints(placeStroke(glyph.strokes[shown.stroke], places[0]).path),
  );
}

function accept(round: Round, line: Point[]): Round {
  const { task, lesson } = round;
  const accepted = { ...round, lines: [...round.lines, line], shown: lesson };
  if (!lesson.done) return { ...accepted, phase: 'write' };
  return task.row ? { ...accepted, phase: 'move', inRow: true, say: [] } : praise(accepted);
}

function praise(round: Round): Round {
  return { ...round, phase: 'done', say: [round.task.praise] };
}
