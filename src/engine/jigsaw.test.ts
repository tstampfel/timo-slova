import { letters } from '../../content/letters';
import { PICTURE } from '../reward/pictures';
import type { Progress } from '../types';
import {
  cutPicture,
  glowingPlace,
  isAllPlaced,
  isLastPuzzle,
  type JigsawGame,
  type Landing,
  jigsawOpen,
  jigsawRounds,
  jigsawSize,
  leaveJigsaw,
  letGo,
  nextJigsaw,
  placeAt,
  remindJigsaw,
  sayJigsawAgain,
  SIZES,
  startJigsaw,
  takePiece,
  TILT,
} from './jigsaw';

/** Finished letters, the first one seen longest ago. Those in `hard` had four misses. */
function finished(ids: string[], hard: string[] = []): Progress {
  const progress: Progress = { version: 1, glyphs: {}, words: [], numbers: [], hand: 'right' };
  ids.forEach((id, day) => {
    const lastSeen = new Date(Date.UTC(2030, 0, day + 1)).toISOString();
    progress.glyphs[id] = { done: true, missesPerStroke: [hard.includes(id) ? 4 : 0], lastSeen };
  });
  return progress;
}
const lineOf = ({ id }: { id: string }) => `line-${id}`;
const roundsOf = (progress: Progress, played: string[] = [], random = () => 0.5) =>
  jigsawRounds(progress, letters, lineOf, played, random);
const idsOf = (progress: Progress, played: string[] = []) =>
  roundsOf(progress, played).map(({ letter }) => letter.id);

describe('the cut', () => {
  test('2 x 2 is the one of issue #170', () => {
    expect(PICTURE).toEqual({ width: 360, height: 330 });
    expect(cutPicture({ rows: 2, cols: 2 }).map(({ path }) => path)).toEqual([
      'M0 0H180V60a22 22 0 0 1 0 44V165H112a22 22 0 0 1 -44 0H0Z',
      'M180 0H360V165H292a22 22 0 0 0 -44 0H180V104a22 22 0 0 0 0 -44Z',
      'M0 165H68a22 22 0 0 0 44 0H180V226a22 22 0 0 0 0 44V330H0Z',
      'M180 165H248a22 22 0 0 1 44 0H360V330H180V270a22 22 0 0 1 0 -44Z',
    ]);
  });

  test.each(SIZES)('$rows rows of $cols: every piece has exactly one place', ({ rows, cols }) => {
    const pieces = cutPicture({ rows, cols });
    expect(pieces).toHaveLength(rows * cols);
    // The outline alone, moved to 0, 0, tells the pieces apart. They are never turned.
    const outlines = pieces.map(({ path, middle }) => {
      const [left, top] = [middle.x - 180 / cols, middle.y - 165 / rows];
      return path.replace(/([HV])([\d.]+)|^M([\d.]+) ([\d.]+)/g, (_, command, to, x, y) => {
        if (!command) return `M${x - left} ${y - top}`;
        return `${command}${Math.round(to - (command === 'H' ? left : top))}`;
      });
    });
    expect(new Set(outlines).size).toBe(pieces.length);
    // The middle of every piece is in its own place and in no other.
    expect(pieces.map(({ middle }) => placeAt({ rows, cols }, middle))).toEqual([...pieces.keys()]);
  });

  test.each(SIZES)('$rows rows of $cols: a knob fits into a hole', ({ rows, cols }) => {
    const knobs = (path: string) =>
      [...path.matchAll(/([HV])([\d.]+)a22 22 0 0 ([01]) (-?\d+) (-?\d+)/g)].map((one) => one);
    const all = cutPicture({ rows, cols }).flatMap(({ path }) => knobs(path));
    // Each seam between two pieces is in both of them: once out and once in.
    expect(all).toHaveLength(2 * (rows * (cols - 1) + cols * (rows - 1)));
    expect(all.filter(([, , , out]) => out === '1')).toHaveLength(all.length / 2);
  });

  test('the box of a piece has room for its knobs', () => {
    const [first, second] = cutPicture({ rows: 2, cols: 2 });
    expect(first.box).toEqual({ left: 0, top: 0, right: 202, bottom: 187 });
    expect(second.box).toEqual({ left: 180, top: 0, right: 360, bottom: 165 });
  });

  test('outside the picture there is no place', () => {
    const cut = { rows: 3, cols: 3 };
    expect(placeAt(cut, { x: 359, y: 329 })).toBe(8);
    for (const at of [
      { x: -1, y: 10 },
      { x: 361, y: 10 },
      { x: 10, y: -1 },
      { x: 10, y: 331 },
    ]) {
      expect(placeAt(cut, at)).toBeUndefined();
    }
  });
});

test.each([
  [undefined, 2, 2],
  [0, 2, 2],
  [5, 2, 2],
  [6, 2, 3],
  [11, 2, 3],
  [12, 3, 3],
  [500, 3, 3],
])('after %s finished puzzles there are %i rows of %i', (done, rows, cols) => {
  expect(jigsawSize(done)).toEqual({ rows, cols });
});

test('it opens with three finished letters', () => {
  expect(jigsawOpen(finished(['I', 'T']), letters)).toBe(false);
  expect(jigsawOpen(finished(['I', 'T', 'A']), letters)).toBe(true);
  const progress = finished(['I', 'T', 'A']);
  progress.glyphs.A.done = false;
  expect(jigsawOpen(progress, letters)).toBe(false);
});

describe('the two letters of a game', () => {
  test('a hard one first, then the one not seen for the longest time', () => {
    expect(idsOf(finished(['I', 'T', 'A', 'M'], ['A']))).toEqual(['A', 'I']);
  });
  test('without a hard one, the two not seen for the longest time', () => {
    expect(idsOf(finished(['T', 'I', 'A', 'M']))).toEqual(['T', 'I']);
  });
  test('of two hard ones the older is first, and the oldest of all the others follows', () => {
    expect(idsOf(finished(['I', 'T', 'A', 'M'], ['T', 'M']))).toEqual(['T', 'I']);
  });
  test('"Još jednom" brings all the others before one comes again', () => {
    const progress = finished(['I', 'T', 'A', 'M', 'O'], ['M']);
    const played: string[] = [];
    for (let game = 0; game < 5; game++) played.push(...idsOf(progress, played));
    expect(played).toEqual(['M', 'I', 'T', 'A', 'O', 'M', 'I', 'T', 'A', 'O']);
  });
  test('with three letters no game has the same one twice or starts with the last one', () => {
    const played: string[] = [];
    for (let game = 0; game < 6; game++) {
      const ids = idsOf(finished(['I', 'T', 'A'], ['A']), played);
      expect(new Set(ids).size).toBe(2);
      expect(ids[0]).not.toBe(played.at(-1));
      played.push(...ids);
    }
  });
});

describe('the pieces of a round', () => {
  test('the size follows the counter, also in the middle of a game', () => {
    const progress = { ...finished(['I', 'T', 'A']), jigsawsDone: 5 };
    expect(roundsOf(progress).map(({ cut }) => cut.cols * cut.rows)).toEqual([4, 6]);
  });
  test('each lies on its own spot, a little turned', () => {
    const progress = { ...finished(['I', 'T', 'A']), jigsawsDone: 12 };
    for (const { spots, tilts } of roundsOf(progress, [], Math.random)) {
      expect([...spots].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
      expect(tilts).toHaveLength(9);
      for (const tilt of tilts) expect(Math.abs(tilt)).toBeLessThanOrEqual(TILT);
    }
    expect(TILT).toBe(6);
  });
});

describe('the game', () => {
  const start = () => startJigsaw(roundsOf(finished(['I', 'T', 'A'])));
  const drop = (game: JigsawGame, piece: number, how: Landing) =>
    letGo(takePiece(game, piece), piece, how);
  const solve = (game: JigsawGame) =>
    [0, 1, 2, 3].reduce((now, piece) => drop(now, piece, 'in'), game);

  test('Timo says what to do and asks', () => {
    expect(start()).toMatchObject({ at: 0, placed: [], say: ['jigsaw'] });
  });

  test('a piece in its place stays there, and only the last one makes Timo speak', () => {
    const before = start();
    const one = drop(before, 2, 'in');
    expect(one).toMatchObject({ placed: [2], held: undefined });
    expect(one.say).toBe(before.say);
    expect(isAllPlaced(one)).toBe(false);
    const all = solve(start());
    expect(isAllPlaced(all)).toBe(true);
    expect(all.say).toEqual(['line-I']);
  });

  test('a piece that is in its place cannot be taken or placed again', () => {
    const one = drop(start(), 2, 'in');
    expect(takePiece(one, 2)).toBe(one);
    expect(letGo(one, 2, 'in')).toBe(one);
    expect(letGo(one, 2, 'miss')).toBe(one);
  });

  test('after the second miss the right place glows, for the piece touched last', () => {
    const first = drop(start(), 1, 'miss');
    expect(first.say).toEqual(['help-shape']);
    expect(glowingPlace(first)).toBeUndefined();
    const second = drop(first, 1, 'miss');
    expect(second.say).not.toBe(first.say); // said again
    expect(glowingPlace(second)).toBe(1);
    const other = takePiece(second, 3);
    expect(glowingPlace(other)).toBeUndefined();
    const back = takePiece(letGo(other, 3, 'back'), 1);
    expect(glowingPlace(back)).toBe(1);
    expect(glowingPlace(letGo(back, 1, 'in'))).toBeUndefined();
  });

  test('misses of two pieces are not added up', () => {
    expect(glowingPlace(drop(drop(start(), 1, 'miss'), 2, 'miss'))).toBeUndefined();
  });

  test('a right piece ends what was said after a miss, and Timo says nothing', () => {
    const missed = letGo(takePiece(start(), 0), 0, 'miss');
    const right = letGo(takePiece(missed, 1), 1, 'in');
    expect(right.say).toEqual([]);
    expect(right.misses).toEqual({ 0: 1 });
  });

  test('a piece that was put back is no miss, and Timo says nothing', () => {
    const before = start();
    const after = drop(drop(before, 1, 'back'), 1, 'back');
    expect(after.say).toBe(before.say);
    expect(glowingPlace(after)).toBeUndefined();
  });

  test('a tapped piece stays picked', () => {
    const picked = drop(start(), 1, 'picked');
    expect(picked).toMatchObject({ held: undefined, touched: 1 });
  });

  test('without a touch he asks once more, but only once, and not when all is done', () => {
    const reminded = remindJigsaw(start());
    expect(reminded.say).toEqual(['jigsaw']);
    expect(remindJigsaw(reminded)).toBe(reminded);
    const done = solve(start());
    expect(remindJigsaw(done)).toBe(done);
    const held = takePiece(start(), 1);
    expect(remindJigsaw(held)).toBe(held);
  });

  test('the speaker asks again, and at the end says the word again', () => {
    const missed = drop(start(), 1, 'miss');
    expect(sayJigsawAgain(missed).say).toEqual(['jigsaw']);
    const done = solve(start());
    expect(sayJigsawAgain(done).say).toEqual(['line-I']);
    expect(sayJigsawAgain(done).say).not.toBe(done.say);
  });

  test('after the background the question comes again, but a finished word does not', () => {
    const held = takePiece(drop(start(), 1, 'miss'), 2);
    expect(leaveJigsaw(held)).toMatchObject({ held: undefined, say: ['jigsaw'] });
    expect(leaveJigsaw(solve(start())).say).toEqual([]);
  });

  test('the next puzzle comes only after a finished one, and there are two', () => {
    const first = start();
    expect(nextJigsaw(first)).toBe(first);
    const done = solve(first);
    expect(isLastPuzzle(done)).toBe(false);
    const second = nextJigsaw(done);
    expect(second).toMatchObject({ at: 1, placed: [], say: ['jigsaw'] });
    const over = solve(second);
    expect(isLastPuzzle(over)).toBe(true);
    expect(nextJigsaw(over)).toBe(over);
  });
});
