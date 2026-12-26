import { soundNear } from './nearSounds';

test('near sounds are found in both orders', () => {
  expect(soundNear('S', 'Š')).toBe(true);
  expect(soundNear('Š', 'S')).toBe(true);
});

test('a letter is not near to itself, nor to one that only shares a neighbour', () => {
  expect(soundNear('Č', 'Č')).toBe(false);
  expect(soundNear('C', 'Ć')).toBe(false);
  expect(soundNear('S', 'Z')).toBe(false);
});
