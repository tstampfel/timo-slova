import { letters } from '../../content/letters';
import { FOODS } from '../hungry/foods';
import { freshProgress } from '../storage/progress';
import type { Glyph } from '../types';
import {
  glowsFor,
  type HungryGame,
  hungryOpen,
  hungryRounds,
  isFed,
  isGameOver,
  leaveHungry,
  nextHungryRound,
  startHungry,
  sayQuestion,
  tapFood,
} from './hungryRobot';
import { soundNear } from './nearSounds';
import { LETTER_ORDER } from './session';

jest.mock('@react-native-async-storage/async-storage', () => ({}));

function progress(done: string[], hard: string[] = []) {
  const saved = freshProgress();
  for (const id of done) {
    const missesPerStroke = [hard.includes(id) ? 4 : 0];
    saved.glyphs[id] = { done: true, missesPerStroke, lastSeen: '2030-01-02T10:00:00.000Z' };
  }
  return saved;
}
const roundsWith = (done: string[], hard?: string[]) =>
  hungryRounds(progress(done, hard), letters, FOODS);

test('the game opens with 5 finished letters', () => {
  expect(hungryOpen(progress(['I', 'T', 'A', 'M']), letters, FOODS)).toBe(false);
  expect(hungryOpen(progress(['I', 'T', 'A', 'M', 'O']), letters, FOODS)).toBe(true);
});

test('a letter without a picture does not count and is never asked', () => {
  const foods = FOODS.filter(({ letter }) => letter !== 'O');
  expect(hungryOpen(progress(['I', 'T', 'A', 'M', 'O']), letters, foods)).toBe(false);
  const saved = progress(['I', 'T', 'A', 'M', 'O', 'E']);
  for (let game = 0; game < 100; game++) {
    const asked = hungryRounds(saved, letters, foods).map(({ letter }) => letter.id);
    expect(asked).not.toContain('O');
  }
});

test.each([5, 9, 20, 30])(
  'with %i letters each round has exactly one right picture and three different sounds',
  (count) => {
    const finished = LETTER_ORDER.slice(0, count);
    for (let game = 0; game < 300; game++) {
      const rounds = roundsWith(finished);
      expect(rounds).toHaveLength(4);
      expect(new Set(rounds.map(({ letter }) => letter.id)).size).toBe(4);
      for (const { letter, foods } of rounds) {
        expect(finished).toContain(letter.id);
        expect(foods).toHaveLength(3);
        expect(foods.filter((food) => food.letter === letter.id)).toHaveLength(1);
        expect(new Set(foods.map((food) => food.letter)).size).toBe(3);
        const near = foods.filter((a) => foods.some((b) => soundNear(a.letter, b.letter)));
        expect(near).toEqual([]);
        const unclear = foods.filter((food) => food.letter !== letter.id && food.unclear);
        expect(unclear).toEqual([]);
      }
    }
  },
);

test('every finished letter is asked sometimes, and the right picture is in every place', () => {
  const rounds = Array.from({ length: 600 }, () => roundsWith(LETTER_ORDER)).flat();
  expect(new Set(rounds.map(({ letter }) => letter.id))).toEqual(new Set(LETTER_ORDER));
  const places = rounds.map(({ letter, foods }) => foods.findIndex((f) => f.letter === letter.id));
  expect(new Set(places)).toEqual(new Set([0, 1, 2]));
});

test.each(LETTER_ORDER)('%s always has three pictures, one of them right', (id) => {
  const others = LETTER_ORDER.filter((one) => one !== id).slice(0, 4);
  for (let game = 0; game < 50; game++) {
    const [{ letter, foods }] = roundsWith([id, ...others], [id]); // a hard one comes first
    expect(letter.id).toBe(id);
    expect(foods).toHaveLength(3);
    expect(foods.filter((food) => food.letter === id)).toHaveLength(1);
  }
});

test('a letter is asked with a clear picture, and with an unclear one only when it has no other', () => {
  const right = Array.from({ length: 600 }, () => roundsWith(LETTER_ORDER))
    .flat()
    .flatMap(({ letter, foods }) => foods.filter((food) => food.letter === letter.id));
  const unclear = right.filter((food) => food.unclear).map(({ word }) => word);
  expect(new Set(unclear)).toEqual(
    new Set(['EKRAN', 'NOS', 'ĐAK', 'LJULJAČKA', 'NJUŠKA', 'DŽIP', 'DŽEP']),
  );
});

test('hard letters come first', () => {
  for (let game = 0; game < 50; game++) {
    const asked = roundsWith(LETTER_ORDER.slice(0, 9), ['M', 'E']).map(({ letter }) => letter.id);
    expect(asked.slice(0, 2).sort()).toEqual(['E', 'M']);
  }
});

describe('playing', () => {
  const glyph = (id: string): Glyph => letters.find((one) => one.id === id)!;
  const food = (word: string) => FOODS.find((one) => one.word === word)!;
  const rounds = [
    { letter: glyph('S'), foods: [food('RIBA'), food('SLON'), food('AUTO')] },
    { letter: glyph('A'), foods: [food('AUTO'), food('KIT'), food('SAT')] },
  ];
  const start = () => startHungry(rounds);
  const tap = (game: HungryGame, ...places: number[]) => places.reduce(tapFood, game);
  const QUESTION = ['hungry', 'sound-s'];

  test('the robot asks, and asks again', () => {
    expect(start()).toMatchObject({ at: 0, misses: 0, say: QUESTION });
    const again = sayQuestion(start());
    expect(again.say).toEqual(QUESTION);
    expect(again.say).not.toBe(start().say); // a new list is said again
  });

  test('the right picture says its word and feeds the robot; more taps change nothing', () => {
    const fed = tap(start(), 1);
    expect(fed).toMatchObject({ tapped: 1, say: ['magic-slon', 'hungry-yum'] });
    expect(isFed(fed)).toBe(true);
    expect(tap(fed, 1)).toBe(fed);
    expect(tap(fed, 0)).toBe(fed);
    expect(sayQuestion(fed)).toBe(fed);
  });

  test('a wrong picture says its word, then the friendly line and the sound once more', () => {
    const game = tap(start(), 0);
    expect(game).toMatchObject({ tapped: 0, misses: 1 });
    expect(game.say).toEqual(['magic-riba', 'help-shape', 'sound-s']);
    expect(isFed(game)).toBe(false);
    expect(isFed(tap(game, 1))).toBe(true);
  });

  test('after the 2nd miss the right picture glows, until the round ends', () => {
    expect(glowsFor(tap(start(), 0), 1)).toBe(false);
    const game = tap(start(), 0, 2);
    expect([0, 1, 2].filter((place) => glowsFor(game, place))).toEqual([1]);
    expect(glowsFor(tap(game, 1), 1)).toBe(false);
    expect(nextHungryRound(tap(game, 1))).toMatchObject({ at: 1, misses: 0 });
  });

  test('the next round comes only after the right picture, and none after the last', () => {
    expect(nextHungryRound(start())).toMatchObject({ at: 0 });
    const second = nextHungryRound(tap(start(), 1));
    expect(second).toMatchObject({ at: 1, say: ['hungry', 'sound-a'] });
    expect(second.tapped).toBeUndefined();
    expect(isGameOver(tap(start(), 1))).toBe(false);
    const last = tap(second, 0);
    expect(isGameOver(last)).toBe(true);
    expect(nextHungryRound(last)).toBe(last);
  });

  test('leaving the app: a miss is asked anew, a fed robot goes on to the next round', () => {
    const missed = leaveHungry(tap(start(), 0));
    expect(missed).toMatchObject({ at: 0, misses: 1, say: QUESTION });
    expect(missed.tapped).toBeUndefined();
    expect(leaveHungry(tap(start(), 1))).toMatchObject({ at: 1, say: ['hungry', 'sound-a'] });
  });
});
