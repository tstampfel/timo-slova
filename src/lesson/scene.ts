// What the lesson screen shows, and how it changes. Joins the stroke checker and the lesson engine
// with the moments when Timo draws. Pure functions, used as a React reducer.
import { next, startLesson, strokesDone } from '../engine/lesson';
import { reactionFor } from '../engine/reactions';
import { guidesFor } from '../canvas/guides';
import { checkStroke } from '../strokes/checkStroke';
import {
  type Box,
  CARD,
  checkFree,
  type FreeCheck,
  helpPlace,
  HOME,
  type Place,
  placeStroke,
} from '../strokes/free';
import { pathToPoints } from '../strokes/path';
import type { Glyph, LessonState, Mood, Point, Reaction, Step, Stroke } from '../types';

/** How far the pen may stray, in writing box units. To be tuned on the tablet. */
export const TOLERANCE = 20;

export type Scene = {
  glyph: Glyph; // with the strokes of the way the child writes it: see checkAlone
  lesson: LessonState;
  shown: LessonState; // what the card shows: behind `lesson` until Timo or the pause is done
  lines: Point[][]; // accepted strokes of the shown step: see inkOf
  places: Place[]; // where the glyph may be, the last good stroke at the first; free only in alone
  card: Box; // the card of the last line written alone
  offCard: boolean; // the last line written alone was good, but did not fit on the card
  // Why the card takes no ink. demo, replay and together: Timo is drawing. finished: the whole
  // letter stays on the card for a moment before the next step or the reward.
  busy: 'demo' | 'replay' | 'together' | 'finished' | null;
  mood: Mood;
  say: string[]; // a new array is a new list to say
};

export type SceneEvent =
  | { type: 'line'; line: Point[]; card?: Box } // the child has drawn a line; on a card, in units
  | { type: 'shown' } // Timo has drawn, and the line he said with it is over
  | { type: 'pauseOver' } // the finished letter has been seen
  | { type: 'listen' } // the child wants to hear the sound
  | { type: 'sayWord' }; // the child wants to hear the word of the reward again

/** Before the first line of a glyph that is written alone. */
export const FREE_START = { places: [HOME], card: CARD, offCard: false };

export function startScene(glyph: Glyph, step: Step = 'watch'): Scene {
  const lesson = startLesson(glyph, step);
  const start = { glyph, lesson, shown: lesson, lines: [], ...FREE_START };
  if (step === 'watch') return { ...start, busy: 'demo', mood: 'show', say: ['step-watch'] };
  return { ...start, busy: null, mood: 'encourage', say: ['glyph-sound', `step-${step}`] };
}

/** The letter is finished and turns into its word. A digit has no word. */
export function hasReward({ glyph, lesson }: Scene): boolean {
  return lesson.done && glyph.words.length > 0;
}

export function takesInk({ busy, lesson }: Scene): boolean {
  return busy === null && !lesson.done;
}

export function nextScene(scene: Scene, event: SceneEvent): Scene {
  switch (event.type) {
    case 'line':
      return takesInk(scene) ? afterLine(scene, event.line, event.card) : scene;
    case 'shown':
      if (scene.busy === 'together') return afterTogether(scene);
      return scene.busy === 'demo' || scene.busy === 'replay' ? afterDemo(scene) : scene;
    case 'pauseOver':
      if (scene.busy !== 'finished') return scene;
      // The reward picture is drawn with the ink of the last step.
      if (scene.lesson.done) return { ...scene, busy: null };
      return { ...scene, busy: null, shown: scene.lesson, lines: [] };
    case 'listen':
      // A tap can come just after the reward has opened. It must not cut off the word.
      if (scene.busy || hasReward(scene)) return scene;
      return { ...scene, say: ['glyph-sound'] };
    case 'sayWord':
      if (scene.busy || !hasReward(scene)) return scene;
      return { ...scene, say: [wordLine(scene.glyph.words[0])] };
  }
}

function afterLine(scene: Scene, line: Point[], card?: Box): Scene {
  const { glyph, lesson } = scene;
  if (lesson.step === 'alone') return afterFreeLine(scene, line, card);
  const result = checkStroke(line, glyph.strokes[lesson.stroke], TOLERANCE);
  const { state, reaction } = next(lesson, { type: 'STROKE', result });
  const { mood, say = [] } = reaction;
  if (result.ok) return accept({ ...scene, lesson: state, mood, say }, [line]);
  return afterMiss(scene, state, reaction);
}

function afterFreeLine(scene: Scene, line: Point[], card = CARD): Scene {
  const { glyph, lesson, result, places, covered, ignored } = checkAlone(scene, line, card);
  if (ignored === 'tap') return scene;
  const offCard = ignored === 'offCard';
  const now = { ...scene, card, offCard };
  // Only the first of them in a row is no miss, so that the help comes in the end.
  if (offCard && !scene.offCard) return { ...now, mood: 'encourage', say: ['help-shape'] };
  if (result.ok) {
    const { state, reaction } = strokesDone(lesson, covered);
    const { mood, say = [] } = reaction;
    return accept({ ...now, glyph, places, lesson: state, mood, say }, inkOf(line, covered));
  }
  const { state, reaction } = next(lesson, { type: 'STROKE', result });
  return afterMiss(now, state, reaction);
}

type Writing = Pick<Scene, 'glyph' | 'lesson' | 'places'>;

/**
 * Checks a line written alone. If it does not fit, but another way to write the letter that begins
 * with the lines written so far, the glyph gets the strokes of that way, and the lesson an entry for
 * each of them.
 */
export function checkAlone(
  { glyph, lesson, places }: Writing,
  line: Point[],
  card = CARD,
): Writing & FreeCheck {
  const { stroke, missesPerStroke } = lesson;
  const check = (strokes: Stroke[]) =>
    checkFree(line, strokes, stroke, places, TOLERANCE, card, hasHelp(lesson));
  const normal = check(glyph.strokes);
  if (!normal.result.ok && !normal.ignored) {
    const written = glyph.strokes.slice(0, stroke);
    for (const strokes of glyph.otherWays ?? []) {
      if (written.some(({ path }, i) => path !== strokes[i]?.path)) continue;
      const other = check(strokes);
      if (other.ignored) return { glyph, lesson, ...other }; // the line goes away, so nothing changes
      if (!other.result.ok) continue;
      const misses = strokes.map((_, i) => missesPerStroke[i] ?? 0);
      return {
        ...{ glyph: { ...glyph, strokes }, lesson: { ...lesson, missesPerStroke: misses } },
        ...other,
      };
    }
  }
  return { glyph, lesson, ...normal };
}

/** The dot is on the card, for a glyph that is written alone. */
export const hasHelp = ({ misses }: LessonState) => guidesFor('alone', misses).dot;

/** The ink has one line for every stroke. A line that covers more is followed by empty ones. */
export function inkOf(line: Point[], covered: number): Point[][] {
  return [line, ...Array.from({ length: covered - 1 }, () => [])];
}

/** Where the dot, the arrow and Timo's drawing go. */
export function placeOfHelp({ glyph, places, card }: Free): Place {
  return helpPlace(places[0], glyph.strokes, card);
}
type Free = Pick<Scene, 'glyph' | 'places' | 'card'>;

/** The places after they have drawn a stroke together: its place is one of them now. */
export function placesAfterHelp(now: Free): Place[] {
  const place = placeOfHelp(now);
  return [place, ...now.places.filter((one) => one !== place)];
}

function afterMiss(scene: Scene, state: LessonState, reaction: Reaction): Scene {
  const { mood, say = [] } = reaction;
  if (reaction.drawTogether) {
    // The cheer for a finished letter waits until the stroke is drawn.
    return { ...scene, lesson: state, busy: 'together', mood: state.done ? 'show' : mood, say };
  }
  const busy = reaction.replayStroke ? 'replay' : null;
  return { ...scene, lesson: state, shown: state, busy, mood, say };
}

function afterDemo(scene: Scene): Scene {
  const { state, reaction } = next(scene.lesson, { type: 'DEMO_DONE' });
  const { mood, say = [] } = reaction;
  return { ...scene, lesson: state, shown: state, busy: null, mood, say };
}

/** The stroke they drew together counts as written. The engine has already moved on. */
function afterTogether(scene: Scene): Scene {
  const { glyph, lesson, shown } = scene;
  const line = pathToPoints(placeStroke(glyph.strokes[shown.stroke], placeOfHelp(scene)).path);
  if (lesson.done) {
    const { mood, say = [] } = reactionFor({ type: 'strokeDone' }, lesson);
    return accept({ ...scene, mood, say }, [line]);
  }
  const accepted = accept({ ...scene, places: placesAfterHelp(scene) }, [line]);
  return lesson.step === shown.step ? accepted : { ...accepted, say: [`step-${lesson.step}`] };
}

/** Keeps the ink. After the last stroke of a step the letter stays on the card for a moment. */
function accept(scene: Scene, ink: Point[][]): Scene {
  const { glyph, lesson, shown } = scene;
  const lines = [...scene.lines, ...ink];
  if (hasReward(scene)) {
    const say = [...scene.say, wordLine(glyph.words[0])];
    return { ...scene, lines, busy: 'finished', shown: lesson, say };
  }
  if (!lesson.done && lesson.step !== shown.step) return { ...scene, lines, busy: 'finished' };
  return { ...scene, lines, busy: null, shown: lesson };
}

/** The voice line of a word: 'MAČKA' is said by 'word-macka'. */
export function wordLine(word: string): string {
  const plain = word.toLowerCase().replaceAll('đ', 'd').normalize('NFD');
  return `word-${plain.replace(/[^a-z]/g, '')}`;
}
