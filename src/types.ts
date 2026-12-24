// Shared contracts. Source of truth: docs/ARCHITECTURE.md.

export type Point = { x: number; y: number }; // 0-100 inside the writing box, y down
export type Stroke = { path: string }; // SVG path in the same units
export type Letter = { id: string; sound: string; strokes: Stroke[]; words: string[] };

export type Step = 'watch' | 'trace' | 'help' | 'alone';
export type Mood = 'idle' | 'watch' | 'show' | 'cheer' | 'think' | 'encourage' | 'sleepy';

export type StrokeResult =
  { ok: true } | { ok: false; why: 'start' | 'direction' | 'shape' | 'coverage' };

export type LessonState = { letter: string; step: Step; stroke: number; misses: number };
export type LessonEvent = { type: 'DEMO_DONE' } | { type: 'STROKE'; result: StrokeResult };
export type Reaction = {
  mood: Mood;
  say?: string; // voice line ID
  effect?: 'sparks' | 'comeAlive';
  replayStroke?: boolean;
};

// next(state, event) => { state, reaction }
// checkStroke(pen, stroke, tolerance) => StrokeResult

export type Progress = {
  version: 1;
  letters: Record<string, { done: boolean; missesPerStroke: number[]; lastSeen: string }>;
  words: string[];
  hand: 'left' | 'right';
};
