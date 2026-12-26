// Which piece the child moves, and where it is let go. Pure functions, run as worklets on the UI
// thread, so a piece never waits for React. All points are on the screen.
// The worklets plugin does not hoist functions: define each one above the ones that call it.
import { type Cut, distanceTo, type Landing, type Piece, placeAt } from '../engine/jigsaw';
import type { Point } from '../types';
import { LOOSE, PICKED, PICTURE_WIDTH, SCREEN, toPicture } from './layout';

const DRAG_FROM = 20; // px from where the finger landed; before that it is a tap
const SNAP = 0.25; // of the width of a piece
const NEAR = 22; // px beside a loose piece that still take it
const RESTED_MS = 700; // down for longer, and another finger came later: a resting hand, no tap
const EDGE = 40; // px that the middle of a piece keeps from the edge of the screen

type Finger = {
  id: number;
  from: Point;
  at: Point;
  dragging: boolean; // stays true
  since: number; // when it landed, in ms
  last: boolean; // no other finger landed after it
};
type Touch = Finger & { piece: number };

export type Table = {
  touch: Touch | null; // the finger that holds a piece
  taps: Finger[]; // that hold none; each may be a tap on a place
  picked: number | null; // by a tap, and no finger is on it
  placed: number[];
  straight: number[]; // the pieces that were touched: they are not turned any more
};

export const EMPTY_TABLE: Table = {
  touch: null,
  taps: [],
  picked: null,
  placed: [],
  straight: [],
};

export type On = {
  cut: Cut;
  pieces: Piece[];
  homes: Point[]; // the middle of every piece where it lies at first
  tilts: number[]; // how it is turned there, in degrees
  places: Point[]; // its middle on the board
};

/** A piece was let go. `to` is the wrong place that was tapped for it. */
export type LetGo = { piece: number; how: Landing; to?: number };
type After = { table: Table; let?: LetGo };

function distance(a: Point, b: Point) {
  'worklet';
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** The loose piece whose shape the finger is on, or else the nearest one just beside it. */
function pieceAt(table: Table, { pieces, homes, tilts }: On, at: Point): number | null {
  'worklet';
  let nearest: number | null = null;
  let distance = NEAR;
  for (let piece = 0; piece < pieces.length; piece++) {
    if (table.placed.includes(piece)) continue;
    const { middle } = pieces[piece];
    // The finger in the box of the picture, as if the piece were not turned.
    const scale = table.picked === piece ? PICKED : LOOSE;
    const angle = table.straight.includes(piece) ? 0 : (tilts[piece] * Math.PI) / 180;
    const [dx, dy] = [(at.x - homes[piece].x) / scale, (at.y - homes[piece].y) / scale];
    const x = middle.x + dx * Math.cos(angle) + dy * Math.sin(angle);
    const y = middle.y - dx * Math.sin(angle) + dy * Math.cos(angle);
    const beside = distanceTo(pieces[piece], { x, y }) * scale;
    if (beside >= distance) continue;
    distance = beside;
    nearest = piece;
  }
  return nearest;
}

/**
 * Only one piece is moved at a time, and then no other finger counts. Of the fingers that hold none,
 * such as those of a resting hand, none is in the way of another. `now` is in ms, on the clock of `lift`.
 */
export function press(table: Table, on: On, id: number, at: Point, now = 0): Table {
  'worklet';
  if (table.touch) return table;
  const piece = pieceAt(table, on, at);
  const finger = { id, from: at, at, dragging: false, since: now, last: true };
  if (piece === null) {
    const earlier = table.taps.map((tap) => ({ ...tap, last: false }));
    return { ...table, taps: [...earlier, finger] };
  }
  const straight = table.straight.includes(piece) ? table.straight : [...table.straight, piece];
  return { ...table, touch: { ...finger, piece }, taps: [], picked: null, straight };
}

function movedTo<T extends Finger>(finger: T, at: Point): T {
  'worklet';
  const dragging = finger.dragging || distance(at, finger.from) > DRAG_FROM;
  return { ...finger, at, dragging };
}

export function move(table: Table, id: number, at: Point): Table {
  'worklet';
  const { touch, taps } = table;
  if (touch?.id === id) return { ...table, touch: movedTo(touch, at) };
  if (!taps.some((tap) => tap.id === id)) return table;
  return { ...table, taps: taps.map((tap) => (tap.id === id ? movedTo(tap, at) : tap)) };
}

/** The middle of the dragged piece. It stays on the screen, also when the finger leaves it. */
export function heldAt({ piece, from, at }: Touch, homes: Point[]): Point {
  'worklet';
  const home = homes[piece];
  return {
    x: Math.min(Math.max(home.x + at.x - from.x, EDGE), SCREEN.width - EDGE),
    y: Math.min(Math.max(home.y + at.y - from.y, EDGE), SCREEN.height - EDGE),
  };
}

/**
 * The place of the board that a finger taps, if it does not slide. Small children press long, so a
 * long press is a tap too, unless another finger landed after it: then it is a resting hand.
 */
function placeUnder(finger: Finger, cut: Cut, now: number): number | undefined {
  'worklet';
  const { at, dragging, since, last } = finger;
  const rests = !last && now - since > RESTED_MS;
  return dragging || rests ? undefined : placeAt(cut, toPicture(at));
}

export function lift(table: Table, { cut, homes, places }: On, id: number, now = 0): After {
  'worklet';
  const { touch, picked, placed } = table;
  if (touch?.id === id) {
    const free = { ...table, touch: null };
    const { piece, dragging } = touch;
    if (!dragging) return { table: { ...free, picked: piece }, let: { piece, how: 'picked' } };
    const middle = heldAt(touch, homes);
    if (distance(middle, places[piece]) <= (SNAP * PICTURE_WIDTH) / cut.cols) {
      return { table: { ...free, placed: [...placed, piece] }, let: { piece, how: 'in' } };
    }
    const onBoard = placeAt(cut, toPicture(middle)) !== undefined;
    return { table: free, let: { piece, how: onBoard ? 'miss' : 'back' } };
  }

  const tap = table.taps.find((one) => one.id === id);
  if (!tap) return { table };
  const taps = table.taps.filter((one) => one.id !== id);
  const free = { ...table, taps };
  const place = placeUnder(tap, cut, now);
  if (picked === null || place === undefined || placed.includes(place)) return { table: free };
  if (place === picked) {
    return {
      table: { ...free, picked: null, placed: [...placed, picked] },
      let: { piece: picked, how: 'in' },
    };
  }
  // It is no miss while another finger, that landed at about the same time, is on the right place.
  if (taps.some((one) => placeUnder(one, cut, now) === picked)) return { table: free };
  return { table: { ...free, picked: null }, let: { piece: picked, how: 'miss', to: place } };
}

/** The touches are gone, as when a hand rests on the screen: a held piece goes back. */
export function cancel(table: Table): After {
  'worklet';
  const free = { ...table, touch: null, taps: [] };
  if (!table.touch) return { table: free };
  return { table: free, let: { piece: table.touch.piece, how: 'back' } };
}
