import { robots } from '../../content/robots';
import { words } from '../../content/words';
import { freshProgress } from '../storage/progress';
import type { Glyph, Progress } from '../types';
import { doorSurprises, magicDoorOpen, pickSurprise } from './magicDoor';
import { LETTER_ORDER } from './session';

jest.mock('@react-native-async-storage/async-storage', () => ({}));

const letters = LETTER_ORDER.map((id): Glyph => {
  return { id, kind: 'letter', sound: `sound-${id}`, strokes: [], words: [] };
});
const all = () => true;

function progress(done: string[], more: Partial<Progress> = {}): Progress {
  const saved = { ...freshProgress(), ...more };
  for (const id of done) {
    const lastSeen = '2030-01-02T10:00:00.000Z';
    saved.glyphs[id] = { done: true, missesPerStroke: [0], lastSeen };
  }
  return saved;
}
const SIX = LETTER_ORDER.slice(0, 6);
const privateWord = { id: 'private', glyphs: ['A'], sound: 'magic-private' };
const surprises = (saved: Progress) =>
  doorSurprises(saved, [privateWord, ...words], robots).map(({ id }) => id);

test('the door is there with 6 finished letters, if Timo can say three of them', () => {
  expect(magicDoorOpen(progress(SIX.slice(1)), letters, all)).toBe(false);
  expect(magicDoorOpen(progress(SIX), letters, all)).toBe(true);
  const can = (...ids: string[]) => {
    return (sound: string) => ids.some((id) => sound === `sound-${id}`);
  };
  expect(magicDoorOpen(progress(SIX), letters, can('I', 'A'))).toBe(false);
  expect(magicDoorOpen(progress(SIX), letters, can('I', 'A', 'O'))).toBe(true);
});

test('the finished words and the robots that are awake come out, never the private word', () => {
  const saved = progress(SIX, { words: ['MAMA', 'private', 'TATA'], robotsAwake: ['Raketa'] });
  expect(surprises(saved)).toEqual(['TATA', 'MAMA', 'MIMI']);
});

test('a robot that is not awake comes only when there are fewer than two others', () => {
  expect(surprises(progress(SIX, { words: ['MAMA', 'TATA'] }))).toEqual(['TATA', 'MAMA']);
  expect(surprises(progress(SIX, { words: ['MAMA'] }))).toEqual(['MAMA', 'MIMI', 'LULU']);
  expect(surprises(progress(SIX, { robotsAwake: ['Raketa'] }))).toEqual(['MIMI', 'LULU']);
});

test('a complete robot that still sleeps comes before a half-built one', () => {
  const two = LETTER_ORDER.slice(0, 10); // all of two worlds and one letter of the third
  const robotParts = LETTER_ORDER.slice(0, 5);
  expect(surprises(progress(two, { words: ['MAMA'], robotParts }))).toEqual(['MAMA', 'MIMI']);
  expect(surprises(progress(two, { robotParts: two }))).toEqual(['MIMI', 'LULU']);
  expect(surprises(progress(two, { robotParts }))).toEqual(['MIMI', 'LULU', 'KIKO']);
});

test('with any 6 finished letters there are two of them', () => {
  for (let from = 0; from + 6 <= LETTER_ORDER.length; from++) {
    const some = progress(LETTER_ORDER.slice(from, from + 6));
    expect(surprises(some).length).toBeGreaterThanOrEqual(2);
  }
});

test('never the same twice in a row, and all of them come', () => {
  const some = words.slice(0, 3);
  let last: string | undefined;
  const seen = new Set<string>();
  for (let game = 0; game < 200; game++) {
    const { id } = pickSurprise(some, last);
    expect(id).not.toBe(last);
    seen.add((last = id));
  }
  expect(seen.size).toBe(3);
  expect(pickSurprise(some, some[0].id, () => 0.999)).toBe(some[2]);
});
