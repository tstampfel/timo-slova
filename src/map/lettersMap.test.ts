import { letters } from '../../content/letters';
import { checkedGlyphs } from '../../content/stroke-order';
import { LETTER_ORDER } from '../engine/session';
import type { Progress, Word } from '../types';
import { lettersMap, lettersShow, WORLDS } from './lettersMap';

function progress(done: string[], started: string[] = []): Progress {
  const seen = (id: string, isDone: boolean, misses: number) => [
    id,
    { done: isDone, missesPerStroke: [misses], lastSeen: '2030-01-02T10:00:00.000Z' },
  ];
  return {
    version: 1,
    glyphs: Object.fromEntries([
      ...done.map((id) => seen(id, true, 0)),
      ...started.map((id) => seen(id, false, 0)),
    ]),
    words: [],
    numbers: [],
    hand: 'right',
  };
}

test('the worlds hold every letter once, in teaching order', () => {
  expect(WORLDS.flatMap(({ letters }) => letters)).toEqual(LETTER_ORDER);
});

test('the first session starts with I in the first world, with nothing marked', () => {
  const map = lettersMap(progress([]), ['I', 'T', 'O']);
  expect(map.session).toEqual(['I']);
  expect(map.world.name).toBe('Raketa');
  expect(map.done).toEqual([]);
});

test('only finished letters are marked, not started ones', () => {
  expect(lettersMap(progress(['I'], ['T']), ['I', 'T', 'O']).done).toEqual(['I']);
});

test('letters without stroke data are passed over', () => {
  expect(lettersMap(progress(['I', 'T']), ['I', 'T', 'O']).session[0]).toBe('O');
});

test('digits in the same progress are not counted as letters', () => {
  expect(lettersMap(progress(['I', '3']), ['I', 'T', 'O']).done).toEqual(['I']);
});

test('the shown world is the one of the letter that starts the session', () => {
  const firstWorld = ['I', 'T', 'A', 'M', 'O'];
  const map = lettersMap(progress(firstWorld), [...firstWorld, 'E']);
  expect(map.session[0]).toBe('E');
  expect(map.world.name).toBe('Garaža');
});

test('a hard letter starts the session and brings back its world', () => {
  const firstWorld = ['I', 'T', 'A', 'M', 'O'];
  const saved = progress(firstWorld);
  saved.glyphs.T.missesPerStroke = [4, 0];
  const map = lettersMap(saved, [...firstWorld, 'E']);
  expect(map.session).toEqual(['T', 'E']);
  expect(map.world.name).toBe('Raketa');
});

describe('the yellow letter', () => {
  const available = ['I', 'T', 'O'];

  test.each([[[]], [['I']], [['I', 'T']], [['T', 'O']], [['I', 'A', 'M']]])(
    'has stroke data and starts the session when %j are done',
    (done) => {
      const map = lettersMap(progress(done), available);
      expect(available).toContain(map.yellow);
      expect(map.yellow).toBe(map.session[0]);
    },
  );

  test('is missing when every letter with stroke data is done, but there is still a session', () => {
    const map = lettersMap(progress(available), available);
    expect(map.yellow).toBeUndefined();
    expect(map.session).toEqual(['I', 'T']);
  });
});

describe('with the real letters', () => {
  const all = letters.map(({ id }) => id);
  const UP_TO_K = ['I', 'T', 'A', 'M', 'O', 'E', 'U', 'S', 'L', 'N', 'V', 'K'];

  /** The new letters, one after the other, until there is none. */
  function offered() {
    const done: string[] = [];
    for (let next = lettersMap(progress([]), all).yellow; next;) {
      done.push(next);
      next = lettersMap(progress(done), all).yellow;
    }
    return done;
  }

  test('all are offered in the letter order, so J comes after K', () => {
    expect(offered()).toEqual(LETTER_ORDER);
    expect(lettersMap(progress(UP_TO_K), all).yellow).toBe('J');
  });

  describe('of which only some are checked', () => {
    const reallyChecked = [...checkedGlyphs];
    const onlyChecked = (ids: string[]) => checkedGlyphs.splice(0, checkedGlyphs.length, ...ids);
    beforeEach(() => onlyChecked([...UP_TO_K, 'C']));
    afterEach(() => onlyChecked(reallyChecked));

    test('the others are passed over, so C comes after K, and then none', () => {
      expect(offered()).toEqual([...UP_TO_K, 'C']);
    });

    test('after the last checked one the finished letters still make a session', () => {
      const map = lettersMap(progress([...UP_TO_K, 'C']), all);
      expect(map.yellow).toBeUndefined();
      expect(map.session).toEqual(['I', 'T']);
    });

    test('a finished J stays finished and comes back for practice, a started one does not', () => {
      const saved = progress([...UP_TO_K, 'J']);
      saved.glyphs.J.missesPerStroke = [4];
      expect(lettersMap(saved, all).session).toEqual(['J', 'C']);
      expect(lettersMap(saved, all).done).toContain('J');
      expect(lettersMap(progress(UP_TO_K, ['J']), all).session).toEqual(['C', 'I']);
    });
  });
});

describe('the word behind the star', () => {
  const tata: Word = { id: 'TATA', glyphs: ['T', 'A', 'T', 'A'], sound: '' };
  const word = (done: string[], started: string[] = []) =>
    lettersMap(progress(done, started), ['I', 'T', 'A'], [tata]).word;

  test('is there only when all its letters are finished', () => {
    expect(word([])).toBeUndefined();
    expect(word(['I', 'T'], ['A'])).toBeUndefined();
    expect(word(['I', 'T', 'A'])).toBe(tata);
  });
});

describe('the show after a lesson', () => {
  const all = letters.map(({ id }) => id);
  /** `finished` was not done on the visit before. */
  const show = (done: string[], finished?: string, hard?: string) => {
    const last = lettersMap(progress(done.filter((id) => id !== finished)), all);
    const saved = progress(done);
    if (hard) saved.glyphs[hard].missesPerStroke = [4];
    return lettersShow(lettersMap(saved, all, [], last));
  };

  test('goes along the path to the next letter', () => {
    expect(show(['I', 'T'], 'T')).toEqual(['open', 'bounce', 'path', 'pop', 'hop']);
  });

  test('is not there when nothing new was finished', () => {
    expect(show(['I', 'T'])).toEqual([]);
    expect(lettersShow(lettersMap(progress(['I', 'T']), all))).toEqual([]); // the app was closed
  });

  test('goes to the card of the next world when a world is finished', () => {
    const world = ['I', 'T', 'A', 'M', 'O'];
    expect(show(world, 'O')).toEqual(['open', 'bounce', 'card', 'pop', 'hop']);
  });

  test('has no path to walk when the next letter is a hard one at or before the finished one', () => {
    expect(show(['I', 'T'], 'T', 'T')).toEqual(['open', 'bounce', 'pop', 'hop']);
    expect(show(['I', 'T'], 'T', 'I')).toEqual(['open', 'bounce', 'pop', 'hop']);
  });

  test('ends after the green letter when no new one is left', () => {
    expect(show(all, 'DŽ')).toEqual(['open', 'bounce']);
  });
});
