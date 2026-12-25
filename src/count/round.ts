// One round of "Koliko ih je?": the child writes how many cogs there are. Joins the stroke checker
// and the lesson engine with the moments when Timo counts or draws. Pure functions, used as a React
// reducer.
import { digits } from '../../content/numbers';
import { next, startLesson } from '../engine/lesson';
import { TOLERANCE } from '../lesson/scene';
import { checkFree, HOME, type Place, placeStroke } from '../strokes/free';
import { pathToPoints } from '../strokes/path';
import type { Glyph, LessonState, Point } from '../types';

export type Round = {
  value: number;
  glyph: Glyph;
  lesson: LessonState; // only the last lesson step, alone
  shown: LessonState; // what the card shows: behind `lesson` until they have drawn together
  lines: Point[][]; // accepted strokes
  places: Place[]; // where the digit may be, the last good stroke at the first
  phase: 'write' | 'count' | Drawing | 'done';
  lit: number; // cogs that Timo has counted, in the count phase
  afterCount: 'write' | Drawing;
  helped: boolean; // the dot and the arrow stay until the digit is written
  say: string[]; // a new array is a new list to say; the numbers of the count phase are not in it
};
type Drawing = 'replay' | 'together'; // Timo draws the current stroke

export type RoundEvent =
  | { type: 'line'; line: Point[] } // the child has drawn a line
  | { type: 'counted' } // Timo has said the number of the last lit cog
  | { type: 'shown' } // Timo has drawn, and the line he said with it is over
  | { type: 'start'; value: number }; // the next round

export function startRound(value: number): Round {
  const glyph = digits.find(({ id }) => id === String(value))!;
  const lesson = startLesson(glyph, 'alone');
  return {
    ...{ value, glyph, lesson, shown: lesson, lines: [], lit: 0, helped: false },
    ...{ places: [HOME], phase: 'write', afterCount: 'write', say: ['how-many'] },
  };
}

export function nextRound(round: Round, event: RoundEvent): Round {
  const { phase, lit, value } = round;
  switch (event.type) {
    case 'line':
      return phase === 'write' ? afterLine(round, event.line) : round;
    case 'counted':
      if (phase !== 'count') return round;
      return lit < value ? { ...round, lit: lit + 1 } : afterCounting(round);
    case 'shown':
      if (phase === 'replay') return tryAgain(round);
      return phase === 'together' ? afterTogether(round) : round;
    case 'start':
      return phase === 'done' ? startRound(event.value) : round;
  }
}

function afterLine(round: Round, line: Point[]): Round {
  const { glyph, lesson } = round;
  const { result, places } = checkFree(line, glyph.strokes, lesson.stroke, round.places, TOLERANCE);
  const { state, reaction } = next(lesson, { type: 'STROKE', result });
  if (result.ok) return accept({ ...round, places, lesson: state, say: reaction.say ?? [] }, line);

  const { drawTogether, replayStroke } = reaction;
  return {
    ...round,
    lesson: state,
    shown: drawTogether ? round.shown : state,
    phase: 'count',
    lit: 1,
    afterCount: drawTogether ? 'together' : replayStroke ? 'replay' : 'write',
  };
}

function afterCounting(round: Round): Round {
  const { afterCount } = round;
  if (afterCount === 'write') return tryAgain(round);
  return { ...round, phase: afterCount, say: afterCount === 'together' ? ['help-together'] : [] };
}

function tryAgain(round: Round): Round {
  return { ...round, phase: 'write', helped: true, say: ['help-start'] };
}

/** The stroke they drew together counts as written. The engine has already moved on. */
function afterTogether(round: Round): Round {
  const { glyph, shown, places } = round;
  // The next line, if there is one, is written alone again.
  return accept(
    { ...round, helped: true, say: ['one-more'] },
    pathToPoints(placeStroke(glyph.strokes[shown.stroke], places[0]).path),
  );
}

function accept(round: Round, line: Point[]): Round {
  const { value, lesson } = round;
  const accepted = { ...round, lines: [...round.lines, line], shown: lesson };
  if (lesson.done) return { ...accepted, phase: 'done', say: [`how-many-${value}`] };
  return { ...accepted, phase: 'write' };
}
