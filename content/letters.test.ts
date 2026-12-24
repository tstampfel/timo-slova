import { letters } from './letters';

const NUMBERS_PER_COMMAND: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, Q: 4, Z: 0 };

/**
 * Only absolute commands and no arcs, so every number is a coordinate. A curve never leaves
 * the box around its control points, so if every number is inside 0-100 the whole path is.
 */
function isInsideBox(path: string): boolean {
  if (!/^M[^M]*$/.test(path)) return false; // one continuous line
  const commands = path.match(/[a-z][^a-z]*/gi) ?? [];
  return commands.every((command) => {
    const numbers = command
      .slice(1)
      .split(/[\s,]+/)
      .filter(Boolean)
      .map(Number);
    return (
      numbers.length === NUMBERS_PER_COMMAND[command[0]] && numbers.every((n) => n >= 0 && n <= 100)
    );
  });
}

test.each([
  ['a line', 'M50 0 V100', true],
  ['a curve', 'M0 50 C0 0 100 0 100 50', true],
  ['a line above the box', 'M50 -1 V100', false],
  ['a curve that may bulge out', 'M0 50 Q50 101 100 50', false],
  ['two separate lines', 'M0 0 L10 10 M20 20 L30 30', false],
  ['a relative command', 'M90 0 l20 0', false],
  ['an arc', 'M0 50 A50 50 0 0 1 100 50', false],
  ['a missing number', 'M0 0 L10', false],
])('the box check handles %s', (_name, path, expected) => {
  expect(isInsideBox(path)).toBe(expected);
});

test('has I, T and O with their sound and first word', () => {
  expect(letters.map(({ id, kind, sound, words }) => [id, kind, sound, words[0]])).toEqual([
    ['I', 'letter', 'sound-i', 'IGLU'],
    ['T', 'letter', 'sound-t', 'TORTA'],
    ['O', 'letter', 'sound-o', 'OKO'],
  ]);
});

test('letter IDs are unique', () => {
  const ids = letters.map((letter) => letter.id);
  expect(new Set(ids).size).toBe(ids.length);
});

test.each(letters)('$id has strokes, all inside the writing box', ({ strokes }) => {
  expect(strokes.length).toBeGreaterThan(0);
  expect(strokes.filter(({ path }) => !isInsideBox(path))).toEqual([]);
});
