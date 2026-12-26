// Which piece the child moves, and where it is let go. Pure functions, run as worklets on the UI
// thread, so a piece never waits for React. All points are on the screen.
// The worklets plugin does not hoist functions: define each one above the ones that call it.
import { type Cut, type Landing, placeAt } from '../engine/jigsaw';
import type { Point } from '../types';
import { PICTURE_WIDTH, SCREEN, toPicture } from './layout';

const DRAG_FROM = 20; // px from where the finger landed; before that it is a tap
const SNAP = 0.25; // of the width of a piece
const REACH = 72; // px to each side of the middle of a loose piece, at most
const EDGE = 40; // px that the middle of a piece keeps from the edge of the screen

type Touch = {
  id: number;
  from: Point;
  at: Point;
  piece: number | null; // the one it took, if there was one
  dragging: boolean; // stays true
};

export type Table = {
  touch: Touch | null; // the finger that counts
  picked: number | null; // by a tap, and no finger is on it
  placed: number[];
};

export const EMPTY_TABLE: Table = { touch: null, picked: null, placed: [] };

export type On = { cut: Cut; homes: Point[]; places: Point[] }; // the middle of every piece

/** A piece was let go. `to` is the wrong place that was tapped for it. */
export type LetGo = { piece: number; how: Landing; to?: number };
type After = { table: Table; let?: LetGo };

function distance(a: Point, b: Point) {
  'worklet';
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** The loose piece whose middle is nearest, if the finger is on it or just beside it. */
function pieceAt({ placed }: Table, homes: Point[], at: Point): number | null {
  'worklet';
  let nearest: number | null = null;
  for (let piece = 0; piece < homes.length; piece++) {
    const home = homes[piece];
    if (placed.includes(piece)) continue;
    if (Math.abs(at.x - home.x) > REACH || Math.abs(at.y - home.y) > REACH) continue;
    if (nearest === null || distance(at, home) < distance(at, homes[nearest])) nearest = piece;
  }
  return nearest;
}

/** Only one piece is moved at a time. A finger or a hand that holds none gives way to the next. */
export function press(table: Table, { homes }: On, id: number, at: Point): Table {
  'worklet';
  if (table.touch && table.touch.piece !== null) return table;
  const piece = pieceAt(table, homes, at);
  const touch = { id, from: at, at, piece, dragging: false };
  return { ...table, touch, picked: piece === null ? table.picked : null };
}

export function move(table: Table, id: number, at: Point): Table {
  'worklet';
  const { touch } = table;
  if (touch?.id !== id) return table;
  const dragging = touch.dragging || distance(at, touch.from) > DRAG_FROM;
  return { ...table, touch: { ...touch, at, dragging } };
}

/** The middle of the dragged piece. It stays on the screen, also when the finger leaves it. */
export function heldAt({ piece, from, at }: Touch, homes: Point[]): Point {
  'worklet';
  const home = homes[piece ?? 0];
  return {
    x: Math.min(Math.max(home.x + at.x - from.x, EDGE), SCREEN.width - EDGE),
    y: Math.min(Math.max(home.y + at.y - from.y, EDGE), SCREEN.height - EDGE),
  };
}

export function lift(table: Table, { cut, homes, places }: On, id: number): After {
  'worklet';
  const { touch, picked, placed } = table;
  if (touch?.id !== id) return { table };
  const free = { ...table, touch: null };
  const { piece, dragging } = touch;
  if (piece !== null && !dragging) {
    return { table: { ...free, picked: piece }, let: { piece, how: 'picked' } };
  }
  if (piece !== null) {
    const middle = heldAt(touch, homes);
    if (distance(middle, places[piece]) <= (SNAP * PICTURE_WIDTH) / cut.cols) {
      return { table: { ...free, placed: [...placed, piece] }, let: { piece, how: 'in' } };
    }
    const onBoard = placeAt(cut, toPicture(middle)) !== undefined;
    return { table: free, let: { piece, how: onBoard ? 'miss' : 'back' } };
  }

  const place = dragging ? undefined : placeAt(cut, toPicture(touch.at));
  if (picked === null || place === undefined || placed.includes(place)) return { table: free };
  if (place !== picked) {
    return { table: { ...free, picked: null }, let: { piece: picked, how: 'miss', to: place } };
  }
  return {
    table: { touch: null, picked: null, placed: [...placed, picked] },
    let: { piece: picked, how: 'in' },
  };
}

/** The touches are gone, as when a hand rests on the screen: a held piece goes back. */
export function cancel(table: Table): After {
  'worklet';
  const piece = table.touch?.piece ?? null;
  const free = { ...table, touch: null };
  return piece === null ? { table: free } : { table: free, let: { piece, how: 'back' } };
}
