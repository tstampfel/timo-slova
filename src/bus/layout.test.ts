import {
  BUS,
  DOOR,
  FIGURE,
  FIGURE_SCALE,
  IN_DOOR,
  seatAt,
  SIGN,
  SUM,
  waitingAt,
  WHEELS,
  WINDOWS,
  WRITING,
} from './layout';

const BUTTONS_END = 112; // "Dalje" and the round arrow
const boxAt = ({ x, y }: { x: number; y: number }) => ({
  left: x + FIGURE.left * FIGURE_SCALE,
  right: x + FIGURE.right * FIGURE_SCALE,
  top: y + FIGURE.top * FIGURE_SCALE,
  bottom: y + FIGURE.bottom * FIGURE_SCALE,
});

test('ten passengers sit behind the windows, five in a row, and do not touch', () => {
  const seats = Array.from({ length: 10 }, (_, seat) => boxAt(seatAt(seat)));
  for (const [seat, box] of seats.entries()) {
    const top = WINDOWS.tops[seat < 5 ? 0 : 1];
    expect(box.left).toBeGreaterThanOrEqual(WINDOWS.left);
    expect(box.right).toBeLessThanOrEqual(WINDOWS.left + WINDOWS.width);
    expect(box.top).toBeGreaterThanOrEqual(top);
    expect(box.bottom).toBeLessThanOrEqual(top + WINDOWS.height);
    if (seat % 5 > 0) expect(box.left).toBeGreaterThan(seats[seat - 1].right);
  }
});

test('three have room at the stop, beside the bus and on the screen', () => {
  const places = [0, 1, 2].map((place) => boxAt(waitingAt(place)));
  expect(places[0].left).toBeGreaterThan(BUS.left + BUS.width);
  expect(places[1].left).toBeGreaterThan(places[0].right);
  expect(places[2].left).toBeGreaterThan(places[1].right);
  expect(places[2].right).toBeLessThan(1280);
  for (const { bottom } of places) expect(bottom).toBeLessThan(WRITING.top);
});

test('the bus and the stop are between the buttons and the card, and the card ends above 732', () => {
  expect(BUS.top).toBeGreaterThan(BUTTONS_END);
  expect(SIGN.top).toBeGreaterThan(BUTTONS_END);
  expect(WHEELS.y + WHEELS.r).toBeLessThan(WRITING.top);
  expect(WRITING.top + WRITING.height).toBeLessThan(732);
  expect(WRITING.left + WRITING.width).toBeLessThan(1280);
  expect(SUM.left + SUM.width).toBeLessThan(WRITING.left);
  expect(SUM.left).toBeGreaterThan(76 + 260); // Timo
});

test('the way in and out goes through the door', () => {
  expect(IN_DOOR.x).toBeGreaterThan(DOOR.left);
  expect(IN_DOOR.x).toBeLessThan(DOOR.left + DOOR.width);
  expect(IN_DOOR.y).toBeGreaterThan(DOOR.top);
  expect(boxAt(IN_DOOR).bottom).toBeLessThanOrEqual(DOOR.top + DOOR.height);
});
