import { WORLDS } from '../map/lettersMap';
import { freshProgress } from '../storage/progress';
import type { Progress } from '../types';
import { isAsleep, partsOf, partsOn, waitingLetters } from './parts';

jest.mock('@react-native-async-storage/async-storage', () => ({}));

const world = (name: string) => WORLDS.find((one) => one.name === name)!;

/** Finished letters, and those of them whose part is on. Without `robotParts`: before the update. */
function progressWith(done: string[], robotParts?: string[]): Progress {
  const lastSeen = '2030-01-01T10:00:00.000Z';
  const glyphs = done.map((id) => [id, { done: true, missesPerStroke: [0], lastSeen }]);
  return { ...freshProgress(), glyphs: Object.fromEntries(glyphs), robotParts };
}

test('every world has one part for each letter', () => {
  for (const one of WORLDS) expect(partsOf(one)).toHaveLength(one.letters.length);
});

test('the parts of a world with 5, 4 and 3 letters, in their order', () => {
  expect(partsOf(world('Raketa'))).toEqual(['legs', 'body', 'arms', 'head', 'antenna']);
  expect(partsOf(world('Farma'))).toEqual(['legs', 'body', 'arms', 'headWithAntenna']);
  expect(partsOf(world('Blizanci'))).toEqual(['bodyWithLegs', 'arms', 'headWithAntenna']);
});

test.each([0, 2, 5])('with %i letters from before the update all their parts wait', (count) => {
  const raketa = world('Raketa');
  const done = raketa.letters.slice(0, count);
  const progress = progressWith(done);
  expect(partsOn(raketa, progress)).toEqual([]);
  expect(waitingLetters(raketa, progress)).toEqual(done);
});

test('a part that is on does not wait any more', () => {
  const progress = progressWith(['I', 'T', 'A'], ['I', 'T']);
  expect(partsOn(world('Raketa'), progress)).toEqual(['legs', 'body']);
  expect(waitingLetters(world('Raketa'), progress)).toEqual(['A']);
});

test('letters of other worlds bring nothing, and a gap leaves none in the robot', () => {
  const progress = progressWith(['I', 'E', 'N', 'K', 'J'], ['I', 'E', 'N', 'K']);
  expect(partsOn(world('Šuma'), progress)).toEqual(['legs', 'body']);
  expect(waitingLetters(world('Šuma'), progress)).toEqual(['J']);
});

test('a robot is asleep from its last part until it wakes up', () => {
  const { letters } = world('Garaža');
  const asleep = (robotParts: string[], robotsAwake?: string[]) =>
    isAsleep(world('Garaža'), { ...progressWith(letters, robotParts), robotsAwake });
  expect(asleep([])).toBe(false);
  expect(asleep(letters.slice(1))).toBe(false);
  expect(asleep(letters)).toBe(true);
  expect(asleep(letters, ['Raketa'])).toBe(true);
  expect(asleep(letters, ['Raketa', 'Garaža'])).toBe(false);
});
