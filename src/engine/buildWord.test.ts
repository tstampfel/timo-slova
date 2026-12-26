import { letters } from '../../content/letters';
import { words } from '../../content/words';
import { freshProgress } from '../storage/progress';
import type { Word } from '../types';
import {
  askAgain,
  askByItself,
  type BuildGame,
  buildRounds,
  buildWordOpen,
  glowsNow,
  isBuilt,
  isLastBuilt,
  isPlaced,
  leaveBuilding,
  nextBuildRound,
  soundOut,
  startBuilding,
  tapCard,
  waitBeforeAsking,
} from './buildWord';
import { soundNear } from './nearSounds';
import { LETTER_ORDER } from './session';

jest.mock('@react-native-async-storage/async-storage', () => ({}));

const lastSeen = '2030-01-02T10:00:00.000Z';
function progress(made: string[], done = LETTER_ORDER) {
  const saved = { ...freshProgress(), words: made };
  for (const id of done) saved.glyphs[id] = { done: true, missesPerStroke: [0], lastSeen };
  return saved;
}
const wordOf = (id: string) => words.find((word) => word.id === id)!;
const made = (...ids: string[]) => ids.map(wordOf);
const roundsWith = (ids: string[], last?: string[], done?: string[]) =>
  buildRounds(progress(ids, done), words, letters, last);
const idsOf = (rounds: ReturnType<typeof buildRounds>) => rounds.map(({ word }) => word.id);
const REPEATS = 200;

describe('when it opens', () => {
  test('with 2 finished magic words', () => {
    expect(buildWordOpen(progress([]), words, letters)).toBe(false);
    expect(buildWordOpen(progress(['TATA']), words, letters)).toBe(false);
    expect(buildWordOpen(progress(['TATA', 'MAMA']), words, letters)).toBe(true);
  });

  test('only words of 3 to 5 cards count', () => {
    const own = (id: string, glyphs: string[]): Word => ({ id, glyphs, sound: 'magic-tata' });
    const short = own('short', ['T', 'A']);
    const long = own('long', ['T', 'A', 'T', 'A', 'T', 'A']);
    const saved = progress(['short', 'long', 'TATA']);
    expect(buildWordOpen(saved, [short, long, ...words], letters)).toBe(false);
  });

  test('a word with a letter that is not finished does not count', () => {
    const saved = progress(['TATA', 'KONJ'], ['I', 'T', 'A', 'M', 'O', 'K']);
    expect(buildWordOpen(saved, words, letters)).toBe(false);
  });

  test('the private word does not count and is never asked: no picture tells which one it is', () => {
    const all = [...words, { ...wordOf('TATA'), id: 'private' }]; // not its real letters
    expect(buildWordOpen(progress(['private', 'MAMA']), all, letters)).toBe(false);
    const saved = progress(['private', 'MAMA', 'TIMO']);
    expect(buildWordOpen(saved, all, letters)).toBe(true);
    for (let game = 0; game < REPEATS; game++) {
      expect(idsOf(buildRounds(saved, all, letters)).sort()).toEqual(['MAMA', 'TIMO']);
    }
  });

  test('a word without a wrong letter that fits does not count', () => {
    const saved = progress(['TATA', 'MAMA'], ['T', 'A', 'M']);
    expect(buildWordOpen(saved, words, letters)).toBe(true);
    const without = progress(['TATA', 'MAMUT'], ['T', 'A', 'M', 'U']);
    expect(buildWordOpen(without, words, letters)).toBe(false);
  });
});

describe('the rounds', () => {
  test('two different finished words', () => {
    for (let game = 0; game < REPEATS; game++) {
      const rounds = idsOf(roundsWith(['TATA', 'MAMA', 'TIMO', 'SAT']));
      expect(new Set(rounds).size).toBe(2);
      for (const id of rounds) expect(['TATA', 'MAMA', 'TIMO', 'SAT']).toContain(id);
    }
  });

  test('first one with 3 cards, then a longer one', () => {
    const all = words.map(({ id }) => id);
    const second = new Set<number>();
    for (let game = 0; game < REPEATS; game++) {
      const [one, two] = roundsWith(all);
      expect(one.word.glyphs).toHaveLength(3);
      second.add(two.word.glyphs.length);
    }
    expect([...second].sort()).toEqual([4, 5]);
  });

  test('without a longer one both are short', () => {
    expect(idsOf(roundsWith(['SAT', 'KONJ'])).sort()).toEqual(['KONJ', 'SAT']);
  });

  test('a new game takes other words, as long as there are enough', () => {
    for (let game = 0; game < REPEATS; game++) {
      const four = ['SAT', 'LAV', 'MAMA', 'TATA'];
      expect(idsOf(roundsWith(four, ['SAT', 'MAMA']))).toEqual(['LAV', 'TATA']);
      expect(idsOf(roundsWith(['SAT', 'MAMA', 'TATA'], ['SAT', 'MAMA']))).toContain('TATA');
    }
  });

  test('with only two words they take turns, never the same one twice in a row', () => {
    for (let game = 0; game < REPEATS; game++) {
      expect(idsOf(roundsWith(['TATA', 'MAMA'], ['MAMA', 'TATA']))).toEqual(['MAMA', 'TATA']);
    }
  });

  test.each(words)('$id: its own cards and one wrong one', (word) => {
    const other = word.id === 'TATA' ? 'MAMA' : 'TATA';
    for (let game = 0; game < REPEATS; game++) {
      const round = roundsWith([word.id, other]).find((one) => one.word === word)!;
      const left = round.cards.map(({ id }) => id);
      for (const id of word.glyphs) left.splice(left.indexOf(id), 1);
      expect(round.cards).toHaveLength(word.glyphs.length + 1);
      expect(left).toHaveLength(1);
      expect(word.glyphs).not.toContain(left[0]);
      expect(word.glyphs.some((id) => soundNear(id, left[0]))).toBe(false);
    }
  });

  test('the wrong letter of KONJ is no part of NJ', () => {
    for (let game = 0; game < REPEATS; game++) {
      const { cards } = roundsWith(['KONJ', 'MAMA'])[0];
      expect(cards.map(({ id }) => id)).not.toContain('J');
      expect(cards.map(({ id }) => id)).not.toContain('N');
    }
  });

  test('the wrong letter is always a finished one', () => {
    const done = ['T', 'A', 'M', 'O'];
    for (let game = 0; game < REPEATS; game++) {
      for (const { cards } of roundsWith(['TATA', 'MAMA'], [], done)) {
        for (const { id } of cards) expect(done).toContain(id);
      }
    }
  });

  test('the cards are mixed, and the wrong one can be anywhere', () => {
    const places = new Set<number>();
    for (let game = 0; game < REPEATS; game++) {
      const { word, cards } = roundsWith(['SAT', 'MAMA'])[0];
      places.add(cards.findIndex(({ id }) => !word.glyphs.includes(id)));
    }
    expect(places.size).toBe(4);
  });
});

/** A game with the cards in the order of the word and the wrong one, I, at the end. */
function gameOf(...ids: string[]): BuildGame {
  const letter = (id: string) => letters.find((one) => one.id === id)!;
  return startBuilding(
    made(...ids).map((word) => ({ word, cards: [...word.glyphs, 'I'].map(letter) })),
  );
}
const tapAll = (game: BuildGame, cards: number[]) => cards.reduce(tapCard, game);

describe('building', () => {
  test('Timo says what to do first', () => {
    expect(gameOf('MAMA', 'KONJ').say).toEqual(['build-word']);
  });

  test('a right card goes to the next place and says only its sound', () => {
    const game = tapCard(gameOf('KONJ', 'MAMA'), 0);
    expect(game.placed).toEqual([0]);
    expect(game.say).toEqual(['sound-k']);
    expect(isPlaced(game, 0)).toBe(true);
    expect(isBuilt(game)).toBe(false);
  });

  test.each([
    ['KONJ', [0, 1, 2], ['sound-nj']],
    ['DŽIP', [0, 1, 2], ['sound-p']],
    ['KRALJ', [0, 1, 2, 3], ['sound-lj']],
    ['MAČAK', [0, 1, 2, 3, 4], ['sound-k']],
  ])('%s is built, and the last card says only its sound', (id, cards, say) => {
    const game = tapAll(gameOf(id, 'MAMA'), cards);
    expect(isBuilt(game)).toBe(true);
    expect(game.say).toEqual(say);
    expect(game.misses).toBe(0);
  });

  test.each([[[0, 1, 2, 3]], [[2, 1, 0, 3]], [[0, 3, 2, 1]], [[2, 3, 0, 1]]])(
    'MAMA: either card of a letter is right (%j)',
    (cards) => {
      const game = tapAll(gameOf('MAMA', 'KONJ'), cards);
      expect(isBuilt(game)).toBe(true);
      expect(game.placed).toEqual(cards);
    },
  );

  test('a wrong card stays, says its sound, and Timo is friendly', () => {
    const game = tapCard(gameOf('KONJ', 'MAMA'), 1);
    expect(game).toMatchObject({ placed: [], misses: 1, tapped: 1 });
    expect(game.say).toEqual(['sound-o', 'help-shape']);
  });

  test('a card that is in its place takes no tap', () => {
    const game = tapCard(gameOf('MAMA', 'KONJ'), 0);
    expect(tapCard(game, 0)).toBe(game);
  });

  test('a finished word takes no tap', () => {
    const game = tapAll(gameOf('KONJ', 'MAMA'), [0, 1, 2]);
    expect(tapCard(game, 3)).toBe(game);
  });
});

describe('the help', () => {
  const glowing = (game: BuildGame) =>
    game.rounds[game.at].cards.flatMap((_, i) => (glowsNow(game, i) ? [i] : []));

  test('after the 2nd miss the right card glows, until it is in its place', () => {
    const once = tapCard(gameOf('KONJ', 'MAMA'), 3);
    expect(glowing(once)).toEqual([]);
    const twice = tapCard(once, 1);
    expect(glowing(twice)).toEqual([0]);
    const right = tapCard(twice, 0);
    expect(glowing(right)).toEqual([]);
    expect(glowing(tapCard(right, 3))).toEqual([]); // the misses begin again
  });

  test('both cards of the same letter glow, but not one that is in its place', () => {
    expect(glowing(tapAll(gameOf('MAMA', 'KONJ'), [4, 4]))).toEqual([0, 2]);
    expect(glowing(tapAll(gameOf('MAMA', 'KONJ'), [0, 1, 4, 4]))).toEqual([2]);
  });
});

describe('what is said again', () => {
  test('the question of now, as a new list', () => {
    const start = gameOf('KONJ', 'MAMA');
    expect(askAgain(start).say).toEqual(['build-word']);
    expect(askAgain(start).say).not.toBe(start.say);
    const later = askAgain(tapAll(start, [0, 3]));
    expect(later).toMatchObject({ say: ['build-next'], tapped: undefined, misses: 1 });
  });

  test('the first question comes once more after 8 seconds, and then no more', () => {
    const start = gameOf('KONJ', 'MAMA');
    expect(waitBeforeAsking(start)).toBe(8000);
    const reminded = askByItself(start);
    expect(reminded.say).toEqual(['build-word']);
    expect(waitBeforeAsking(reminded)).toBeUndefined();
    expect(waitBeforeAsking(tapCard(reminded, 3))).toBeUndefined();
  });

  test('after a right card it comes after 2 seconds, and once more after 8', () => {
    const right = tapCard(gameOf('KONJ', 'MAMA'), 0);
    expect(waitBeforeAsking(right)).toBe(2000);
    const asked = askByItself(right);
    expect(asked).toMatchObject({ say: ['build-next'], tapped: undefined });
    expect(waitBeforeAsking(asked)).toBe(8000);
    expect(waitBeforeAsking(askByItself(asked))).toBeUndefined();
  });

  test('after a miss or the speaker there are 8 seconds, not 2', () => {
    const right = tapCard(gameOf('KONJ', 'MAMA'), 0);
    expect(waitBeforeAsking(tapCard(right, 3))).toBe(8000);
    expect(waitBeforeAsking(askAgain(right))).toBe(8000);
  });

  test('a finished word is not asked for again', () => {
    const built = tapAll(gameOf('KONJ', 'MAMA'), [0, 1, 2]);
    expect(askAgain(built)).toBe(built);
    expect(askByItself(built)).toBe(built);
    expect(waitBeforeAsking(built)).toBeUndefined();
  });
});

describe('the end of a word', () => {
  const built = tapAll(gameOf('KONJ', 'MAMA'), [0, 1, 2]);

  test('only a finished word is sounded out, and then the next one can come', () => {
    const start = gameOf('KONJ', 'MAMA');
    expect(soundOut(start)).toBe(start);
    expect(nextBuildRound(start)).toBe(start);
    expect(nextBuildRound(built)).toBe(built); // it was not sounded out yet
    const sounding = soundOut(built);
    expect(sounding.sounding).toBe(true);
    const next = nextBuildRound(sounding);
    expect(next).toMatchObject({ at: 1, placed: [], sounding: false, say: ['build-word'] });
  });

  test('the game is over with the last word', () => {
    expect(isLastBuilt(built)).toBe(false);
    const last = tapAll(nextBuildRound(soundOut(built)), [0, 1, 2, 3]);
    expect(isLastBuilt(last)).toBe(true);
    const sounding = soundOut(last);
    expect(nextBuildRound(sounding)).toBe(sounding);
  });

  test('after the background: the question, or the finished word, or nothing new', () => {
    const missed = tapCard(gameOf('KONJ', 'MAMA'), 3);
    expect(leaveBuilding(missed)).toMatchObject({ say: ['build-word'], tapped: undefined });
    expect(leaveBuilding(built).sounding).toBe(true);
    const sounding = soundOut(built);
    expect(leaveBuilding(sounding)).toBe(sounding);
  });
});
