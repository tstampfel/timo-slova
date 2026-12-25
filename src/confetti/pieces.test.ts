import { CONFETTI_MS, type Piece, placeAt, pieces, STILL_STARS } from './pieces';

const around = { x: 840, y: 330 };
const at = (all: Piece[], ms: number) => all.map((piece) => placeAt(piece, ms));
const onScreen = ({ x, y }: { x: number; y: number }) => x > 0 && x < 1280 && y > 0 && y < 800;

test('about 40 small pieces and about 120 big ones, in all shapes and colours', () => {
  expect(pieces('small', around)).toHaveLength(40);
  expect(pieces('big', around)).toHaveLength(120);
  for (const size of ['small', 'big'] as const) {
    const all = pieces(size, around);
    expect(new Set(all.map(({ shape }) => shape)).size).toBe(4);
    expect(new Set(all.map(({ color }) => color)).size).toBe(6);
    expect(new Set(all.map(({ shape, color }) => `${shape} ${color}`)).size).toBeGreaterThan(12);
  }
});

test('the small ones burst out of the picture and then fall', () => {
  const all = pieces('small', around);
  for (const place of at(all, 0)) expect(place).toMatchObject(around);
  const early = at(all, 500);
  const end = at(all, CONFETTI_MS.small);
  expect(early.filter(({ y }) => y < around.y).length).toBeGreaterThan(10);
  end.forEach(({ y }, i) => expect(y).toBeGreaterThan(early[i].y));
});

test('the big ones fall from above the screen, all over it, and are gone below it at the end', () => {
  const all = pieces('big', around);
  for (const { y } of at(all, 0)) expect(y).toBeLessThan(-20);
  for (const { y } of at(all, CONFETTI_MS.big)) expect(y).toBeGreaterThan(820);
  const middle = at(all, CONFETTI_MS.big / 2).filter(onScreen);
  expect(middle.length).toBeGreaterThan(50);
  for (const left of [0, 320, 640, 960]) {
    expect(middle.filter(({ x }) => x >= left && x < left + 320).length).toBeGreaterThan(5);
  }
});

test('without motion there are a few stars around the picture, not under it', () => {
  const stars = pieces('still', around);
  expect(stars).toHaveLength(STILL_STARS);
  expect(new Set(stars.map(({ shape }) => shape))).toEqual(new Set(['star']));
  for (const place of at(stars, 0)) {
    expect(onScreen(place)).toBe(true);
    expect(Math.abs(place.x - around.x)).toBeGreaterThan(250);
  }
});

test('a screen can choose the places of the still stars', () => {
  const places = [
    { x: 416, y: 90 },
    { x: 1000, y: 706 },
  ];
  const stars = pieces('still', around, places);
  expect(stars.map(({ shape }) => shape)).toEqual(['star', 'star']);
  expect(at(stars, 0)).toMatchObject(places);
});
