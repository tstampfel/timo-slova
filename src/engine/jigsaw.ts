import type { Glyph, Point, Progress } from '../types';
import { history, isDone } from './session';
import { shuffled } from './steps';

// The rules of the game "Slagalica" are described under "Learning loop" in docs/ARCHITECTURE.md.

const UNLOCKED_BY = 3; // finished letters
const PUZZLES = 2; // in a game
const GLOW_AFTER = 2; // misses with one piece
const MOST_ASKED = 2; // times by himself in a puzzle
export const TILT = 6; // degrees, of a loose piece at most

const WIDTH = 360; // of a reward picture
const HEIGHT = 330;
const KNOB = 22; // the radius

export type Cut = { rows: number; cols: number };

/** From few pieces to many: the next one comes after every 6 finished puzzles. */
export const SIZES: Cut[] = [
  { rows: 2, cols: 2 },
  { rows: 2, cols: 3 },
  { rows: 3, cols: 3 },
];
const FOR_NEXT_SIZE = 6;

export function jigsawSize(done = 0): Cut {
  return SIZES[Math.min(Math.floor(done / FOR_NEXT_SIZE), SIZES.length - 1)];
}

/** In the box of the picture. A piece is known by its place: 0 is top left, then along the rows. */
export type Piece = {
  path: string;
  knobs: boolean; // on its inner sides; the others have holes there
  joints: Point[]; // the middle of each knob or hole
  middle: Point; // without the knobs
  body: { left: number; top: number; right: number; bottom: number }; // without the knobs
  box: { left: number; top: number; right: number; bottom: number }; // with the knobs
};

/**
 * Cuts the picture. Every second piece, as on a chessboard, has a knob on each side that is not the
 * edge of the picture, and the others have a hole there.
 */
export function cutPicture({ rows, cols }: Cut): Piece[] {
  return Array.from({ length: rows * cols }, (_, place) => {
    const [row, col] = [Math.floor(place / cols), place % cols];
    const [left, right] = [(col * WIDTH) / cols, ((col + 1) * WIDTH) / cols];
    const [top, bottom] = [(row * HEIGHT) / rows, ((row + 1) * HEIGHT) / rows];
    const middle = { x: (left + right) / 2, y: (top + bottom) / 2 };
    const inner = { top: row > 0, right: col < cols - 1, bottom: row < rows - 1, left: col > 0 };
    // To a whole number away from the middle of the picture, as in the 2 x 2 cut of issue #170.
    const y = middle.y < HEIGHT / 2 ? Math.floor(middle.y) : Math.ceil(middle.y);

    const out = (row + col) % 2 === 0;
    // Clockwise around the piece, so a turn to the same side is always a knob.
    const arc = (dx: number, dy: number) =>
      `a${KNOB} ${KNOB} 0 0 ${out ? 1 : 0} ${dx * 2 * KNOB} ${dy * 2 * KNOB}`;
    const path = [
      `M${left} ${top}`,
      inner.top ? `H${middle.x - KNOB}${arc(1, 0)}` : '',
      `H${right}`,
      inner.right ? `V${y - KNOB}${arc(0, 1)}` : '',
      `V${bottom}`,
      inner.bottom ? `H${middle.x + KNOB}${arc(-1, 0)}` : '',
      `H${left}`,
      inner.left ? `V${y + KNOB}${arc(0, -1)}` : '',
      'Z',
    ].join('');

    const reach = (side: boolean) => (out && side ? KNOB : 0);
    const box = {
      left: left - reach(inner.left),
      top: top - reach(inner.top),
      right: right + reach(inner.right),
      bottom: bottom + reach(inner.bottom),
    };
    const joints = [
      ...(inner.top ? [{ x: middle.x, y: top }] : []),
      ...(inner.right ? [{ x: right, y }] : []),
      ...(inner.bottom ? [{ x: middle.x, y: bottom }] : []),
      ...(inner.left ? [{ x: left, y }] : []),
    ];
    return { path, knobs: out, joints, middle, body: { left, top, right, bottom }, box };
  });
}

/** How far a point of the picture is from the shape of a piece: 0 on it, also on its knobs. */
export function distanceTo({ body, knobs, joints }: Piece, { x, y }: Point): number {
  'worklet';
  const beside = Math.hypot(
    Math.max(body.left - x, 0, x - body.right),
    Math.max(body.top - y, 0, y - body.bottom),
  );
  let distance = beside;
  for (const joint of joints) {
    const away = Math.hypot(x - joint.x, y - joint.y);
    if (knobs) distance = Math.min(distance, Math.max(away - KNOB, 0));
    else if (beside === 0 && away < KNOB) distance = KNOB - away;
  }
  return distance;
}

/** The place at a point of the picture, without looking at the knobs. */
export function placeAt({ rows, cols }: Cut, { x, y }: Point): number | undefined {
  'worklet';
  if (x < 0 || y < 0 || x >= WIDTH || y >= HEIGHT) return undefined;
  return Math.floor((y * rows) / HEIGHT) * cols + Math.floor((x * cols) / WIDTH);
}

const finishedOf = (progress: Progress, letters: Glyph[]) =>
  letters.filter(({ id }) => isDone(progress, id));

export function jigsawOpen(progress: Progress, letters: Glyph[]): boolean {
  return finishedOf(progress, letters).length >= UNLOCKED_BY;
}

export type JigsawRound = {
  letter: Glyph;
  line: string; // voice line ID: its sound and its word
  cut: Cut;
  spots: number[]; // where each piece lies at first
  tilts: number[]; // of each piece there, in degrees
};

/**
 * The two puzzles of a game: a hard letter first, then the one not seen for the longest time.
 * `played` are the letters of the games before in this visit, in their order. They come again only
 * when all the others were there, the one played longest ago first.
 */
export function jigsawRounds(
  progress: Progress,
  letters: Glyph[],
  lineOf: (letter: Glyph) => string,
  played: string[] = [],
  random = Math.random,
): JigsawRound[] {
  const playedAt = ({ id }: Glyph) => played.lastIndexOf(id); // -1 is not played yet
  const seenAt = ({ id }: Glyph) => history(progress, [id]).lastSeen;
  const all = finishedOf(progress, letters).sort(
    (a, b) => playedAt(a) - playedAt(b) || seenAt(a) - seenAt(b),
  );
  const isHard = (one: Glyph) => playedAt(one) < 0 && history(progress, [one.id]).hard;
  const first = all.find(isHard) ?? all[0];
  const picked = [first, ...all.filter((one) => one !== first)].slice(0, PUZZLES);
  return picked.map((letter, i) => {
    const cut = jigsawSize((progress.jigsawsDone ?? 0) + i);
    const pieces = Array.from({ length: cut.rows * cut.cols }, (_, piece) => piece);
    return {
      letter,
      line: lineOf(letter),
      cut,
      spots: shuffled(pieces, random),
      tilts: pieces.map(() => TILT * (2 * random() - 1)),
    };
  });
}

/**
 * How the child let go of a piece: in its place, in a wrong one, beside the picture, or with a tap,
 * so that it stays picked until a place is tapped.
 */
export type Landing = 'in' | 'miss' | 'back' | 'picked';

export type JigsawGame = {
  rounds: JigsawRound[];
  at: number; // the puzzle that is played
  placed: number[]; // the pieces that are in their places
  misses: Record<number, number>; // of each piece
  held?: number; // the piece under the finger
  touched?: number; // the last one that was
  asked: number; // how often Timo has asked by himself in this puzzle
  say: string[]; // voice line IDs; a new list is said, also when it has the same lines
};

const QUESTION = 'jigsaw';
const MISSED = 'help-shape';

export function startJigsaw(rounds: JigsawRound[], at = 0): JigsawGame {
  return { rounds, at, placed: [], misses: {}, asked: 1, say: [QUESTION] };
}

export const isAllPlaced = ({ rounds, at, placed }: JigsawGame) =>
  placed.length === rounds[at].spots.length;

export const isLastPuzzle = ({ rounds, at }: JigsawGame) => at === rounds.length - 1;

/** The place that shows where the piece goes: of the one touched last, after its 2nd miss. */
export function glowingPlace({ touched, misses, placed }: JigsawGame): number | undefined {
  if (touched === undefined || placed.includes(touched)) return undefined;
  return (misses[touched] ?? 0) >= GLOW_AFTER ? touched : undefined;
}

export function takePiece(game: JigsawGame, piece: number): JigsawGame {
  return game.placed.includes(piece) ? game : { ...game, held: piece, touched: piece };
}

export function letGo(game: JigsawGame, piece: number, how: Landing): JigsawGame {
  if (game.placed.includes(piece)) return game;
  const free = { ...game, held: undefined };
  if (how === 'miss') {
    const misses = { ...game.misses, [piece]: (game.misses[piece] ?? 0) + 1 };
    return { ...free, misses, say: [MISSED] };
  }
  if (how !== 'in') return free;
  const next = { ...free, placed: [...game.placed, piece] };
  if (isAllPlaced(next)) return { ...next, say: [game.rounds[game.at].line] };
  // What he said after a miss does not fit any more, and there is nothing new to say.
  return game.say[0] === MISSED ? { ...next, say: [] } : next;
}

/** The child has waited. */
export function remindJigsaw(game: JigsawGame): JigsawGame {
  if (isAllPlaced(game) || game.held !== undefined || game.asked >= MOST_ASKED) return game;
  return { ...game, asked: game.asked + 1, say: [QUESTION] };
}

/** The child has tapped the speaker. */
export function sayJigsawAgain(game: JigsawGame): JigsawGame {
  return { ...game, say: [isAllPlaced(game) ? game.rounds[game.at].line : QUESTION] };
}

/** The child left the app: what was said and held last does not come back. */
export const leaveJigsaw = (game: JigsawGame): JigsawGame =>
  isAllPlaced(game) ? { ...game, say: [] } : { ...game, held: undefined, say: [QUESTION] };

export function nextJigsaw(game: JigsawGame): JigsawGame {
  return isAllPlaced(game) && !isLastPuzzle(game) ? startJigsaw(game.rounds, game.at + 1) : game;
}
