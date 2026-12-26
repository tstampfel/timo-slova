import { cutPicture, SIZES, TILT } from '../engine/jigsaw';
import { PICTURE } from '../reward/pictures';
import { BOARD, CARD, homesOf, LOOSE, PIECES, spotAt, toPicture, toScreen } from './layout';

const LINE = 4 * LOOSE; // around a piece

describe.each(SIZES)('$rows rows of $cols', (cut) => {
  const pieces = cutPicture(cut);
  const spots = pieces.map((_, i) => i);

  // Any piece may lie on any spot.
  test.each(spots)('piece %i fits on every spot, also when it is turned', (piece) => {
    const { box, middle } = pieces[piece];
    for (const spot of spots) {
      const order = spots.map((one) => (one === piece ? spot : one === spot ? piece : one));
      const home = homesOf(cut, order)[piece];
      const cell = spotAt(cut, spot);
      for (const degrees of [-TILT, 0, TILT]) {
        const angle = (degrees * Math.PI) / 180;
        for (const x of [box.left, box.right]) {
          for (const y of [box.top, box.bottom]) {
            const [dx, dy] = [(x - middle.x) * LOOSE, (y - middle.y) * LOOSE];
            const corner = {
              x: home.x + dx * Math.cos(angle) - dy * Math.sin(angle),
              y: home.y + dx * Math.sin(angle) + dy * Math.cos(angle),
            };
            expect(corner.x).toBeGreaterThanOrEqual(cell.left - LINE);
            expect(corner.x).toBeLessThanOrEqual(cell.left + cell.width + LINE);
            expect(corner.y).toBeGreaterThanOrEqual(cell.top - LINE);
            expect(corner.y).toBeLessThanOrEqual(cell.top + cell.height + LINE);
          }
        }
      }
    }
  });
});

test('the pieces lie beside the board, above the navigation bar', () => {
  expect(PIECES.left).toBeGreaterThan(CARD.left + CARD.width);
  expect(PIECES.left + PIECES.width).toBeLessThan(1280);
  expect(PIECES.top).toBeGreaterThan(0);
  expect(PIECES.top + PIECES.height).toBeLessThanOrEqual(732);
});

test('the picture is in the middle of its card', () => {
  const [from, to] = [toScreen({ x: 0, y: 0 }), toScreen({ x: PICTURE.width, y: PICTURE.height })];
  expect(Math.abs(from.x - CARD.left - (CARD.left + CARD.width - to.x))).toBeLessThan(2);
  expect(Math.abs(from.y - CARD.top - (CARD.top + CARD.height - to.y))).toBeLessThan(2);
  expect(toPicture(to)).toEqual({ x: expect.closeTo(360), y: expect.closeTo(330) });
  expect(BOARD.scale).toBeGreaterThan(LOOSE); // a piece grows when it is moved
});
