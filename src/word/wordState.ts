// A word is written letter by letter. Each letter is the last step of a lesson, with the same
// checker and the same help. Pure functions, used as a React reducer.
import { startLesson } from '../engine/lesson';
import { FREE_START, nextScene, type Scene, type SceneEvent, takesInk } from '../lesson/scene';
import type { Glyph, Point, Word } from '../types';

export type WordState = {
  start: string; // the line that says which word to write
  glyphs: Glyph[]; // one for each letter of the word
  written: Point[][][]; // the ink of every finished letter
  scene: Scene; // the letter on the card
};

/** With `greeted` the start line has been said already. */
export function startWord(word: Word, letters: Glyph[], greeted = false): WordState {
  const glyphs = word.glyphs.map((id) => letters.find((letter) => letter.id === id)!);
  const start = `${word.sound}-start`;
  return { start, glyphs, written: [], scene: startLetter(glyphs[0], greeted ? [] : [start]) };
}

export function allWritten({ glyphs, written }: WordState): boolean {
  return written.length === glyphs.length;
}

/** All is written, and the last letter has been seen on the card. */
export function isOver(state: WordState): boolean {
  return allWritten(state) && state.scene.busy === null;
}

export function nextWordState(state: WordState, event: SceneEvent): WordState {
  const { start, glyphs, written } = state;
  if (event.type === 'listen') {
    // Only what is said changes: the lines, the misses and the help stay.
    return takesInk(state.scene) ? { ...state, scene: { ...state.scene, say: [start] } } : state;
  }
  if (event.type === 'pauseOver' && state.scene.busy === 'finished' && !allWritten(state)) {
    // The same `say`, so the sound of the last letter is not cut off or said again.
    return { ...state, scene: startLetter(glyphs[written.length], state.scene.say) };
  }

  const scene = nextScene(state.scene, event);
  const finished = scene.lesson.done && scene.busy === null;
  if (!finished || isOver(state) || state.scene.busy === 'finished') return { ...state, scene };

  const now = { ...state, written: [...written, scene.lines] };
  const { sound } = glyphs[written.length];
  return { ...now, scene: { ...scene, busy: 'finished', say: [sound] } };
}

function startLetter(glyph: Glyph, say: string[]): Scene {
  const lesson = startLesson(glyph, 'alone');
  return {
    glyph: { ...glyph, words: [] }, // in a word a letter does not turn into its own picture
    lesson,
    shown: lesson,
    lines: [],
    ...FREE_START,
    busy: null,
    mood: 'show',
    say,
  };
}
