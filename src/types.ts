// Shared contracts. Source of truth: docs/ARCHITECTURE.md.

export type Point = { x: number; y: number }; // 0-100 inside the writing box, y down
export type Stroke = { path: string }; // SVG path in the same units
export type Glyph = {
  id: string; // 'M' or '3'
  kind: 'letter' | 'digit';
  sound: string; // voice line ID
  strokes: Stroke[];
  otherWays?: Stroke[][]; // also right, but only when writing alone
  words: string[]; // picture words, the first one is the reward; empty for digits
};
export type Word = {
  id: string; // 'KONJ', also what Progress.words stores
  glyphs: string[]; // ['K', 'O', 'NJ']
  sound: string; // voice line ID
};
export type NumberLesson = {
  value: number; // 0-20
  glyphs: string[]; // ['3'], or ['1', '0'] for ten
  sound: string; // voice line ID
};

export type Step = 'watch' | 'trace' | 'help' | 'alone';
export type Mood = 'idle' | 'watch' | 'show' | 'cheer' | 'think' | 'encourage' | 'sleepy';

export type StrokeResult =
  { ok: true } | { ok: false; why: 'start' | 'direction' | 'shape' | 'coverage' };

export type LessonState = {
  glyph: string;
  step: Step;
  stroke: number; // index of the expected stroke
  misses: number; // on this stroke, in this step
  missesPerStroke: number[]; // one entry per stroke, highest count in this lesson
  done: boolean;
};
export type LessonEvent = { type: 'DEMO_DONE' } | { type: 'STROKE'; result: StrokeResult };
export type Reaction = {
  mood: Mood;
  say?: string[]; // voice line IDs, played in order
  effect?: 'sparks' | 'comeAlive';
  replayStroke?: boolean; // after 2 misses, or 3 when writing alone
  drawTogether?: boolean; // after 4 misses, then the lesson moves on
};

// next(state, event) => { state, reaction }
// checkStroke(pen, stroke, tolerance) => StrokeResult

// `at` is how many letters or numbers were finished then, `game` an ID as in Progress.games
export type Offer = { at: number; game: string };

export type Progress = {
  version: 1;
  // lastSeen: full ISO timestamp, UTC
  glyphs: Record<string, { done: boolean; missesPerStroke: number[]; lastSeen: string }>;
  words: string[]; // Word IDs, the one made last at the end
  numbers: number[]; // values counted correctly
  numberSeen?: Record<string, string>; // when each was finished last, as lastSeen; from the first writing of 11 to 20 on
  games?: string[]; // IDs of the games played to the end, such as 'how-many', and 'words' once opened
  lastOffer?: { letters?: Offer; numbers?: Offer }; // the last game Timo offered on each map
  addingRight?: number; // right sums that counted for the steps of 'adding': see src/engine/adding.ts
  takingRight?: number; // the same for 'taking': see src/engine/taking.ts
  feedingRight?: number; // rounds of "Nahrani Timu" without a miss, up to 3: see src/engine/feedTimo.ts
  robotParts?: string[]; // letters whose part is on its robot; the part of any other finished letter waits
  robotsAwake?: string[]; // names of the worlds whose robot is awake
  jigsawsDone?: number; // finished puzzles of 'jigsaw'
  lastDots?: string; // the picture finished last in "Spoji točke"
  hand: 'left' | 'right';
};
