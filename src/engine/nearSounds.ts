/** Letters that sound too much alike to be in one round of a game with sounds. */
const NEAR_SOUNDS = [
  ['Č', 'Ć'],
  ['DŽ', 'Đ'],
  ['S', 'Š'],
  ['Z', 'Ž'],
  ['C', 'Č'],
  ['L', 'LJ'],
  ['N', 'NJ'],
];

export function soundNear(a: string, b: string): boolean {
  return NEAR_SOUNDS.some((pair) => a !== b && pair.includes(a) && pair.includes(b));
}
