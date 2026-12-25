import { scaleToFit } from './shrink';

const middle = { x: 50, y: 50 };
const fits = (x: number, y: number) => Math.abs(x) <= 60 && Math.abs(y) <= 60;

test('ink that fits keeps its size, other ink gets just small enough', () => {
  expect(scaleToFit([{ x: -10, y: 110 }], middle, fits)).toBe(1);
  expect(scaleToFit([middle, { x: 130, y: 50 }], middle, fits)).toBeCloseTo(0.75);
});
