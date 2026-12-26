import { cutPicture, SIZES, TILT } from '../engine/jigsaw';
import { cancel, EMPTY_TABLE, heldAt, lift, move, press, type Table } from './hand';
import { BOARD, homesOf, LOOSE, toScreen } from './layout';

const CUT = { rows: 3, cols: 3 };
const homes = homesOf(CUT, [0, 1, 2, 3, 4, 5, 6, 7, 8]);
const places = cutPicture(CUT).map(({ middle }) => toScreen(middle));
const on = { cut: CUT, homes, places, pieces: cutPicture(CUT), tilts: homes.map(() => 0) };
const beside = ({ x, y }: { x: number; y: number }, dx = 0, dy = 0) => ({ x: x + dx, y: y + dy });
const WIDTH = (360 / 3) * BOARD.scale; // of a piece on the board

/** Piece 4 is taken a little beside its middle, and dragged until its middle is at `to`. */
function drag(to: { x: number; y: number }, table: Table = EMPTY_TABLE) {
  const taken = press(table, on, 1, beside(homes[4], 10, -8));
  return move(taken, 1, beside(to, 10, -8));
}

describe('a drag', () => {
  test('moves the piece with the finger, from where it was taken', () => {
    const table = drag({ x: 700, y: 300 });
    expect(table.touch).toMatchObject({ piece: 4, dragging: true });
    expect(heldAt(table.touch!, homes)).toEqual({ x: 700, y: 300 });
  });

  test('begins after 20 px, so a trembling finger does not move the piece', () => {
    const taken = press(EMPTY_TABLE, on, 1, homes[4]);
    expect(move(taken, 1, beside(homes[4], 12, 16)).touch!.dragging).toBe(false);
    const far = move(taken, 1, beside(homes[4], 13, 16));
    expect(far.touch!.dragging).toBe(true);
    // Back at the start it is still a drag.
    expect(lift(move(far, 1, homes[4]), on, 1).let).toEqual({ piece: 4, how: 'back' });
  });

  test.each([
    ['in the middle of its place', 0, 0, 'in'],
    ['24 % of its width beside it', 0.24, 0, 'in'],
    ['24 % below it', 0, 0.24, 'in'],
    ['26 % beside it', 0.26, 0, 'miss'],
    ['20 % beside and 20 % below it', 0.2, 0.2, 'miss'],
  ])('let go %s', (_, dx, dy, how) => {
    const dropped = lift(drag(beside(places[4], dx * WIDTH, dy * WIDTH)), on, 1);
    expect(dropped.let).toEqual({ piece: 4, how });
    expect(dropped.table).toMatchObject({
      touch: null,
      picked: null,
      placed: how === 'in' ? [4] : [],
    });
  });

  test('in a wrong place it is a miss, beside the picture it is not', () => {
    expect(lift(drag(places[0]), on, 1).let).toEqual({ piece: 4, how: 'miss' });
    expect(lift(drag({ x: 200, y: 500 }), on, 1).let).toEqual({ piece: 4, how: 'back' });
  });

  test('never leaves the screen, also when the finger does', () => {
    for (const to of [
      { x: -300, y: 400 },
      { x: 5000, y: 400 },
      { x: 640, y: -300 },
      { x: 640, y: 5000 },
    ]) {
      const { x, y } = heldAt(drag(to).touch!, homes);
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(1280);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(800);
      expect(lift(drag(to), on, 1).let).toEqual({ piece: 4, how: 'back' });
    }
  });
});

describe('taps', () => {
  const tap = (table: Table, at: { x: number; y: number }) => lift(press(table, on, 1, at), on, 1);
  const picked = () => tap(EMPTY_TABLE, homes[4]).table;

  test('a tapped piece stays picked, also after a second tap', () => {
    const first = tap(EMPTY_TABLE, homes[4]);
    expect(first).toMatchObject({ table: { picked: 4 }, let: { piece: 4, how: 'picked' } });
    expect(tap(first.table, homes[4])).toEqual(first);
  });

  test('then a tap on its place puts it there, and on another one it is a miss', () => {
    // Anywhere in the place.
    expect(tap(picked(), beside(places[4], 0.45 * WIDTH))).toMatchObject({
      table: { touch: null, picked: null, placed: [4] },
      let: { piece: 4, how: 'in' },
    });
    expect(tap(picked(), places[7])).toMatchObject({
      table: { picked: null, placed: [] },
      let: { piece: 4, how: 'miss', to: 7 },
    });
  });

  test('a tap on a full place or beside the picture leaves it picked', () => {
    const table = { ...picked(), placed: [7] };
    expect(tap(table, places[7])).toEqual({ table });
    expect(tap(table, { x: 200, y: 500 })).toEqual({ table });
  });

  test('a finger that slides over the board is no tap', () => {
    const slid = move(press(picked(), on, 1, places[7]), 1, beside(places[7], 30));
    expect(lift(slid, on, 1)).toEqual({ table: picked() });
  });

  test('another piece can be picked instead, and a picked one can be dragged', () => {
    expect(press(picked(), on, 1, homes[2])).toMatchObject({ picked: null, touch: { piece: 2 } });
    expect(lift(drag(places[4], picked()), on, 1).let).toEqual({ piece: 4, how: 'in' });
  });

  test('without a picked piece a tap on a place does nothing', () => {
    expect(tap(EMPTY_TABLE, places[4])).toEqual({ table: EMPTY_TABLE });
  });

  test('a piece in its place is not taken where it lay', () => {
    const table = { ...EMPTY_TABLE, placed: [4] };
    expect(press(table, on, 1, homes[4]).touch).toBeNull();
  });
});

describe('more fingers', () => {
  test('while one moves a piece, the others do nothing', () => {
    const table = drag({ x: 700, y: 300 });
    expect(press(table, on, 2, homes[1])).toBe(table);
    expect(press(table, on, 2, places[1])).toBe(table);
    expect(move(table, 2, { x: 0, y: 0 })).toBe(table);
    expect(lift(table, on, 2)).toEqual({ table });
  });

  test('a hand that rests beside the pieces does not stop another finger', () => {
    const resting = press(EMPTY_TABLE, on, 1, { x: 200, y: 700 });
    const taken = press(resting, on, 2, homes[4]);
    expect(taken.touch).toMatchObject({ id: 2, piece: 4 });
    expect(lift(taken, on, 1)).toEqual({ table: taken });
  });
});

describe('two fingers with a picked piece', () => {
  const picked = { ...EMPTY_TABLE, picked: 4 };
  const right = () => press(picked, on, 1, places[4]);
  const both = () => press(right(), on, 2, places[7]);

  test('a later touch that holds no piece does not replace the one on a place', () => {
    const first = lift(both(), on, 1);
    expect(first.let).toEqual({ piece: 4, how: 'in' });
    expect(lift(first.table, on, 2)).toEqual({ table: { ...EMPTY_TABLE, placed: [4] } });
  });

  test('nor when the later one is lifted first', () => {
    const second = lift(both(), on, 2);
    expect(second.let).toBeUndefined();
    expect(lift(second.table, on, 1).let).toEqual({ piece: 4, how: 'in' });
  });

  test.each([
    ['on the board', places[7]],
    ['on the right place', places[4]],
    ['beside the board', { x: 200, y: 700 }],
  ])('a hand that rests %s blocks no tap', (_, at) => {
    const resting = press(picked, on, 1, at);
    const tapped = lift(press(resting, on, 2, places[4]), on, 2);
    expect(tapped.let).toEqual({ piece: 4, how: 'in' });
    expect(lift(tapped.table, on, 1).let).toBeUndefined();
  });

  test('a hand that rests on the board since before a piece was picked never counts as a tap', () => {
    const resting = press(EMPTY_TABLE, on, 1, places[7]);
    const { table } = lift(press(resting, on, 2, homes[4]), on, 2);
    expect(table.picked).toBe(4);
    expect(lift(table, on, 1)).toEqual({ table });
  });

  test('when Android takes the touches away, none of them counts later', () => {
    const { table } = cancel(both());
    expect(table).toEqual(picked);
    expect(lift(table, on, 1)).toEqual({ table: picked });
  });
});

describe('a finger that is down for long, with a picked piece', () => {
  const picked = { ...EMPTY_TABLE, picked: 4 };

  test.each([200, 2000, 5000])('alone on the board it is a tap, after %i ms too', (ms) => {
    const on4 = press(picked, on, 1, places[4], 1000);
    expect(lift(on4, on, 1, 1000 + ms).let).toEqual({ piece: 4, how: 'in' });
    const on7 = press(picked, on, 1, places[7], 1000);
    expect(lift(on7, on, 1, 1000 + ms).let).toEqual({ piece: 4, how: 'miss', to: 7 });
  });

  test.each([4, 7])('it rests on place %i while another one taps a wrong place', (place) => {
    const resting = press(picked, on, 1, places[place], 0);
    const tapped = lift(press(resting, on, 2, places[8], 1800), on, 2, 1900);
    expect(tapped.let).toEqual({ piece: 4, how: 'miss', to: 8 });
    // Also when the piece was picked again in the meantime.
    const again = { ...tapped.table, picked: 4 };
    expect(lift(again, on, 1, 2000)).toEqual({ table: picked });
  });

  test.each([4, 7])('it rests on place %i while another one taps beside the board', (place) => {
    const resting = press(picked, on, 1, places[place], 0);
    const { table } = lift(press(resting, on, 2, { x: 200, y: 700 }, 1800), on, 2, 1900);
    expect(table.picked).toBe(4);
    expect(lift(table, on, 1, 2000)).toEqual({ table: picked });
  });

  test('beside a resting hand a long press is still a tap', () => {
    const resting = press(picked, on, 1, places[7], 0);
    const pressed = press(resting, on, 2, places[4], 2000);
    expect(lift(pressed, on, 2, 5000).let).toEqual({ piece: 4, how: 'in' });
  });

  test('does not block a tap on the right place', () => {
    const resting = press(picked, on, 1, places[7], 0);
    const tapped = lift(press(resting, on, 2, places[4], 2000), on, 2, 2100);
    expect(tapped.let).toEqual({ piece: 4, how: 'in' });
  });

  test('two fingers that land at about the same time still belong together', () => {
    const both = press(press(picked, on, 1, places[4], 2000), on, 2, places[7], 2100);
    const second = lift(both, on, 2, 2200);
    expect(second.let).toBeUndefined();
    expect(lift(second.table, on, 1, 2300).let).toEqual({ piece: 4, how: 'in' });
  });

  test('a piece that is held for long is still picked when it is lifted', () => {
    const held = press(EMPTY_TABLE, on, 1, homes[4], 0);
    expect(lift(held, on, 1, 5000).let).toEqual({ piece: 4, how: 'picked' });
  });
});

describe('when Android cancels the touches', () => {
  test.each([
    ['a dragged piece', () => drag(places[4])],
    ['a touched piece', () => press(EMPTY_TABLE, on, 1, homes[4])],
    ['a piece picked before', () => press({ ...EMPTY_TABLE, picked: 4 }, on, 1, homes[4])],
  ])('%s goes back, and it is no miss', (_, table) => {
    expect(cancel(table())).toMatchObject({
      table: { touch: null, picked: null, placed: [] },
      let: { piece: 4, how: 'back' },
    });
  });

  test('a picked piece that no finger touches stays picked', () => {
    const table = press({ ...EMPTY_TABLE, picked: 4 }, on, 1, places[7]);
    expect(cancel(table)).toEqual({ table: { ...EMPTY_TABLE, picked: 4 } });
  });
});

describe.each(SIZES)('a touch on a loose piece, $rows rows of $cols', (cut) => {
  const pieces = cutPicture(cut);
  const lying = homesOf(
    cut,
    pieces.map((_, i) => pieces.length - 1 - i),
  );
  /** Where a point of the picture is on the screen, on the loose piece. */
  const onPiece = (piece: number, tilt: number, x: number, y: number) => {
    const { middle } = pieces[piece];
    const angle = (tilt * Math.PI) / 180;
    const [dx, dy] = [(x - middle.x) * LOOSE, (y - middle.y) * LOOSE];
    return beside(
      lying[piece],
      dx * Math.cos(angle) - dy * Math.sin(angle),
      dx * Math.sin(angle) + dy * Math.cos(angle),
    );
  };

  test.each([-TILT, 0, TILT])('takes it anywhere, knobs too, turned by %i', (tilt) => {
    const table = { cut, homes: lying, places, pieces, tilts: pieces.map(() => tilt) };
    pieces.forEach(({ box, body, joints, knobs }, piece) => {
      const points = [
        { x: body.left + 1, y: body.top + 1 },
        { x: body.right - 1, y: body.top + 1 },
        { x: body.left + 1, y: body.bottom - 1 },
        { x: body.right - 1, y: body.bottom - 1 },
      ];
      if (knobs) {
        expect(joints.length).toBeGreaterThan(1);
        points.push(...joints);
        // The very ends of the knobs.
        for (const { x, y } of joints) {
          if (x === body.left) points.push({ x: box.left + 1, y });
          if (x === body.right) points.push({ x: box.right - 1, y });
          if (y === body.top) points.push({ x, y: box.top + 1 });
          if (y === body.bottom) points.push({ x, y: box.bottom - 1 });
        }
        expect(points).toHaveLength(4 + 2 * joints.length);
      }
      for (const { x, y } of points) {
        const { touch } = press(EMPTY_TABLE, table, 1, onPiece(piece, tilt, x, y));
        expect(touch!.piece).toBe(piece);
      }
    });
  });

  test('just beside it takes it too, far from all of them takes none', () => {
    const table = { cut, homes: lying, places, pieces, tilts: pieces.map(() => 0) };
    const { body, middle } = pieces[0];
    const beyond = (px: number) => onPiece(0, 0, body.left - px / LOOSE, middle.y - 40);
    expect(press(EMPTY_TABLE, table, 1, { x: 700, y: 400 }).touch).toBeNull();
    if (pieces.length === 4) expect(press(EMPTY_TABLE, table, 1, beyond(15)).touch!.piece).toBe(0);
  });
});

test('between two pieces the one whose shape is touched wins, not the one with the nearer middle', () => {
  const cut = SIZES[0];
  const pieces = cutPicture(cut); // 0 has a knob on its right side, 1 a hole on its left
  const lying = [
    { x: 1000, y: 300 },
    { x: 1000 + 74.7 + 18.3 + 74.7, y: 300 + 60 }, // its corner lies beside the knob
  ];
  const all = { cut, homes: lying, places, pieces: pieces.slice(0, 2), tilts: [0, 0] };
  const knob = {
    x: 1000 + 74.7 + 16,
    y: 300 + (pieces[0].joints[0].y - pieces[0].middle.y) * LOOSE,
  };
  expect(press(EMPTY_TABLE, all, 1, knob).touch!.piece).toBe(0);
});
