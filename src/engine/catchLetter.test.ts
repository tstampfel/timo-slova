import { letters } from '../../content/letters';
import { freshProgress } from '../storage/progress';
import type { Glyph } from '../types';
import {
  allPopped,
  BALLOONS,
  catchLetterOpen,
  type CatchGame,
  catchRounds,
  glows,
  isOver,
  isRoundDone,
  nextCatchRound,
  sayAgain,
  startCatching,
  tapBalloon,
} from './catchLetter';
import { LETTER_ORDER } from './session';

jest.mock('@react-native-async-storage/async-storage', () => ({}));

const everything = () => true;
const vowelsOnly = (sound: string) => /^sound-[iaoeu]$/.test(sound);

function progress(done: string[], hard: string[] = []) {
  const saved = freshProgress();
  for (const id of done) {
    const missesPerStroke = [hard.includes(id) ? 4 : 0];
    saved.glyphs[id] = { done: true, missesPerStroke, lastSeen: '2030-01-02T10:00:00.000Z' };
  }
  return saved;
}
const roundsWith = (count: number, canSay: (sound: string) => boolean = everything) =>
  catchRounds(progress(LETTER_ORDER.slice(0, count)), letters, canSay);
const ids = (glyphs: Glyph[]) => glyphs.map(({ id }) => id);

test('the game opens with 4 finished letters', () => {
  expect(catchLetterOpen(progress(['I', 'T', 'A']), letters, everything)).toBe(false);
  expect(catchLetterOpen(progress(['I', 'T', 'A', 'M']), letters, everything)).toBe(true);
});

test('it stays closed while fewer than three finished letters can be said', () => {
  expect(catchLetterOpen(progress(['I', 'T', 'A', 'M']), letters, vowelsOnly)).toBe(false);
  expect(catchLetterOpen(progress(['I', 'T', 'A', 'M', 'O']), letters, vowelsOnly)).toBe(true);
});

test.each(LETTER_ORDER.map((_, i) => i + 1).filter((count) => count >= 4))(
  'with %i letters there are three rounds of six balloons, two of them right',
  (count) => {
    const finished = LETTER_ORDER.slice(0, count);
    for (let game = 0; game < 100; game++) {
      const rounds = roundsWith(count);
      expect(new Set(rounds.map(({ letter }) => letter.id)).size).toBe(3);
      for (const { letter, balloons } of rounds) {
        expect(balloons).toHaveLength(BALLOONS);
        expect(balloons.filter((one) => one === letter)).toHaveLength(2);
        expect(finished).toEqual(expect.arrayContaining(ids(balloons)));
        // With 4 letters one wrong letter comes twice, with more all are different.
        expect(new Set(balloons).size).toBe(count === 4 ? 4 : 5);
      }
    }
  },
);

test('letters that look or sound alike are never shown together', () => {
  const apart = [
    ...['LJ', 'NJ', 'DŽ'].flatMap((two) => ['L', 'N', 'J', 'D', 'Ž'].map((one) => [two, one])),
    ...[
      ['Č', 'Ć'],
      ['DŽ', 'Đ'],
      ['S', 'Š'],
      ['Z', 'Ž'],
      ['C', 'Č'],
    ],
  ];
  for (let game = 0; game < 500; game++) {
    for (const { balloons } of roundsWith(30)) {
      const shown = ids(balloons);
      expect(apart.filter((pair) => pair.every((id) => shown.includes(id)))).toEqual([]);
    }
  }
});

test('every finished letter is asked sometimes, and the right ones are not always in one place', () => {
  const games = Array.from({ length: 600 }, () => roundsWith(30)).flat();
  expect(new Set(games.map(({ letter }) => letter.id)).size).toBe(30);
  const places = games.flatMap(({ letter, balloons }) =>
    balloons.flatMap((one, i) => (one === letter ? [i] : [])),
  );
  expect(new Set(places).size).toBe(BALLOONS);
});

test('hard letters come first', () => {
  const saved = progress(LETTER_ORDER.slice(0, 9), ['M', 'E']);
  for (let game = 0; game < 50; game++) {
    const asked = catchRounds(saved, letters, everything).map(({ letter }) => letter.id);
    expect(asked.slice(0, 2).sort()).toEqual(['E', 'M']);
  }
});

test('a letter that cannot be said is on no balloon, so every tap is heard', () => {
  for (const { balloons } of roundsWith(5, vowelsOnly)) {
    expect(balloons).toHaveLength(BALLOONS);
    expect(new Set(ids(balloons))).toEqual(new Set(['I', 'A', 'O']));
  }
});

describe('playing', () => {
  const glyph = (id: string) => letters.find((one) => one.id === id)!;
  const [M, A, T, O, I] = ['M', 'A', 'T', 'O', 'I'].map(glyph);
  const rounds = [
    { letter: M, balloons: [A, M, T, M, O, I] },
    { letter: A, balloons: [A, M, T, A, O, I] },
  ];
  const start = () => startCatching(rounds);
  const tap = (game: CatchGame, ...balloons: number[]) => balloons.reduce(tapBalloon, game);

  test('Timo asks and says the sound, and can say it again', () => {
    expect(start().say).toEqual(['catch-letter', 'sound-m']);
    expect(sayAgain(start()).say).toEqual(['sound-m']);
  });

  test('a right balloon pops and says its sound, and the second one ends the round', () => {
    const one = tap(start(), 3);
    expect(one).toMatchObject({ popped: [3], misses: 0, say: ['sound-m'] });
    expect(isRoundDone(one)).toBe(false);
    const both = tap(one, 1);
    expect(both).toMatchObject({ popped: [3, 1], say: ['sound-m', 'bravo'] });
    expect(isRoundDone(both)).toBe(true);
  });

  test('a wrong balloon stays, says its own sound and then the asked one, and costs nothing', () => {
    const game = tap(start(), 2);
    expect(game).toMatchObject({ popped: [], misses: 1, tapped: 2, say: ['sound-t', 'sound-m'] });
    expect(isRoundDone(tap(game, 1, 3))).toBe(true);
  });

  test('after the second wrong tap the right balloons glow until the round ends', () => {
    expect(glows(tap(start(), 2), 1)).toBe(false);
    const game = tap(start(), 2, 2);
    expect([0, 1, 2, 3, 4, 5].filter((i) => glows(game, i))).toEqual([1, 3]);
    expect(glows(tap(game, 1), 3)).toBe(true);
    const next = nextCatchRound(tap(game, 1, 3));
    expect(next).toMatchObject({ at: 1, misses: 0 });
    expect(glows(next, 0)).toBe(false);
  });

  test('a second tap on a popped balloon, and any tap after the round, changes nothing', () => {
    const one = tap(start(), 1);
    expect(tap(one, 1)).toBe(one);
    const both = tap(one, 3);
    expect(tap(both, 3)).toBe(both);
    expect(tap(both, 0)).toBe(both);
    expect(sayAgain(both)).toBe(both);
  });

  test('the next round asks for its own letter; it cannot come early', () => {
    expect(nextCatchRound(tap(start(), 1))).toMatchObject({ at: 0 });
    const second = nextCatchRound(tap(start(), 1, 3));
    expect(second).toMatchObject({ at: 1, popped: [], say: ['catch-letter', 'sound-a'] });
    expect(second.tapped).toBeUndefined();
  });

  test('the popped balloons of the rounds before are still known', () => {
    expect(allPopped(start())).toEqual([]);
    expect(allPopped(tap(start(), 0, 3))).toEqual([{ round: 0, balloon: 3 }]);
    const second = tap(nextCatchRound(tap(start(), 3, 1)), 3);
    expect(allPopped(second)).toEqual([
      { round: 0, balloon: 1 },
      { round: 0, balloon: 3 },
      { round: 1, balloon: 3 },
    ]);
  });

  test('the game is over after the last round', () => {
    expect(isOver(tap(start(), 1, 3))).toBe(false);
    const last = tap(nextCatchRound(tap(start(), 1, 3)), 0, 3);
    expect(isOver(last)).toBe(true);
    expect(nextCatchRound(last)).toBe(last);
  });
});
