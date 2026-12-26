import { letters } from '../../content/letters';
import type { NumberLesson, Progress, Word } from '../types';
import {
  LETTER_ORDER,
  madeWords,
  nextWord,
  offeredLetters,
  offeredNumbers,
  pickLetters,
  pickNumbers,
} from './session';

type GlyphProgress = Progress['glyphs'][string];

const at = (day: number, hour = 10) => new Date(Date.UTC(2030, 0, day, hour)).toISOString();
const easy = (lastSeen: string): GlyphProgress => ({
  done: true,
  missesPerStroke: [0, 3],
  lastSeen,
});
const hard = (lastSeen: string): GlyphProgress => ({
  done: true,
  missesPerStroke: [0, 4],
  lastSeen,
});
const unfinished = (lastSeen: string): GlyphProgress => ({ ...hard(lastSeen), done: false });

function progress(glyphs: Progress['glyphs'], rest: Partial<Progress> = {}): Progress {
  return { version: 1, glyphs, words: [], numbers: [], hand: 'right', ...rest };
}

describe('letters', () => {
  const world1 = ['I', 'T', 'A', 'M', 'O'];

  test('the first session is only the first letter', () => {
    expect(pickLetters(progress({}), world1)).toEqual(['I']);
  });

  test('new letters follow the letter order, whatever the order of the data', () => {
    expect(pickLetters(progress({ I: easy(at(1)) }), ['O', 'M', 'A', 'T', 'I'])[0]).toBe('T');
    expect(pickLetters(progress({ I: easy(at(1)), T: easy(at(2)) }), ['O', 'I', 'T'])[0]).toBe('O');
  });

  test('every letter with data has a place in the letter order', () => {
    expect(letters.filter(({ id }) => !LETTER_ORDER.includes(id))).toEqual([]);
    expect(new Set(LETTER_ORDER).size).toBe(30);
  });

  test('no hard letter: the new one, then the one seen longest ago', () => {
    const seen = progress({ I: easy(at(3)), T: easy(at(1)), A: easy(at(2)) });
    expect(pickLetters(seen, world1)).toEqual(['M', 'T']);
  });

  test('one hard letter comes before the new one', () => {
    const seen = progress({ I: easy(at(1)), T: hard(at(2)) });
    expect(pickLetters(seen, world1)).toEqual(['T', 'A']);
  });

  test('two or more hard letters: the two seen longest ago, and no new one', () => {
    const two = progress({ I: hard(at(2)), T: hard(at(1)), A: easy(at(1, 0)) });
    expect(pickLetters(two, world1)).toEqual(['T', 'I']);
    const three = progress({ I: hard(at(3)), T: hard(at(2)), A: hard(at(1)) });
    expect(pickLetters(three, world1)).toEqual(['A', 'T']);
  });

  test('an unfinished letter is still the new one, also after many misses', () => {
    const seen = progress({ I: easy(at(1)), T: unfinished(at(2)) });
    expect(pickLetters(seen, world1)).toEqual(['T', 'I']);
  });

  test('two sessions on the same day are told apart, and ties go by letter order', () => {
    const sameDay = progress({ I: easy(at(1, 17)), T: easy(at(1, 9)) });
    expect(pickLetters(sameDay, world1)).toEqual(['A', 'T']);
    const tie = progress({ T: easy(at(1)), I: easy(at(1)) });
    expect(pickLetters(tie, world1)).toEqual(['A', 'I']);
  });

  test('with only I, T and O, all done: two review letters, a hard one first', () => {
    const available = ['I', 'T', 'O'];
    const allEasy = progress({ I: easy(at(3)), T: easy(at(1)), O: easy(at(2)) });
    expect(pickLetters(allEasy, available)).toEqual(['T', 'O']);
    const oneHard = progress({ I: hard(at(3)), T: easy(at(1)), O: easy(at(2)) });
    expect(pickLetters(oneHard, available)).toEqual(['I', 'T']);
  });
});

describe('numbers', () => {
  const lessons: NumberLesson[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((value) => ({
    value,
    glyphs: String(value).split(''),
    sound: '',
  }));
  const digits = (day: number) =>
    Object.fromEntries([...'0123456789'].map((digit) => [digit, easy(at(day))]));

  test('new numbers go 1-5, 6-9, 0, 10', () => {
    const numbers: number[] = [];
    for (let i = 0; i < lessons.length; i++) {
      numbers.push(pickNumbers(progress(digits(1), { numbers }), lessons)[0]);
    }
    expect(numbers).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 10]);
  });

  test('a number written but not counted starts again', () => {
    const seen = progress({ '1': easy(at(1)), '2': easy(at(2)) }, { numbers: [1] });
    expect(pickNumbers(seen, lessons)).toEqual([2, 1]);
  });

  test('hard numbers follow the same rules as hard letters', () => {
    const one = progress({ '1': easy(at(1)), '2': hard(at(2)) }, { numbers: [1, 2] });
    expect(pickNumbers(one, lessons)).toEqual([2, 3]);
    const two = progress({ '1': hard(at(2)), '2': hard(at(1)) }, { numbers: [1, 2] });
    expect(pickNumbers(two, lessons)).toEqual([2, 1]);
  });

  test('a single finished number, with nothing new, is a session of its own', () => {
    const seen = progress({ '1': easy(at(1)) }, { numbers: [1] });
    expect(pickNumbers(seen, lessons.slice(1, 2))).toEqual([1]);
  });

  test('letters and numbers do not affect each other', () => {
    const seen = progress({ I: hard(at(1)), T: hard(at(2)), '1': hard(at(3)) }, { numbers: [1] });
    expect(pickNumbers(seen, lessons)).toEqual([1, 2]);
    expect(pickLetters(seen, ['I', 'T', 'O'])).toEqual(['I', 'T']);
  });

  const all = lessons.map(({ value }) => value);

  test.each(['0', '1'])('10 is hard when %s is hard', (digit) => {
    const seen = progress({ ...digits(1), [digit]: hard(at(2)) }, { numbers: all });
    // 10 is dated by its other, older digit, so it comes before the hard digit itself.
    expect(pickNumbers(seen, lessons)).toEqual([10, Number(digit)]);
  });

  test('when all are done, 10 takes the older date of its two digits', () => {
    const seen = progress({ ...digits(3), '0': easy(at(1)), '1': easy(at(2)) }, { numbers: all });
    expect(pickNumbers(seen, lessons)).toEqual([0, 10]);
  });
});

describe('the numbers 11 to 20', () => {
  const values = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
  const teens = values.slice(11);
  const lessons: NumberLesson[] = values.map((value) => ({
    value,
    glyphs: String(value).split(''),
    sound: '',
  }));
  let minute: number;
  const now = () => new Date(Date.UTC(2030, 0, 1, 0, minute++)).toISOString();
  beforeEach(() => (minute = 0));

  /** One lesson, saved as the app does it. */
  function play(saved: Progress, value: number, hardDigit?: string) {
    for (const id of String(value)) {
      saved.glyphs[id] = id === hardDigit ? hard(now()) : easy(now());
    }
    if (!saved.numbers.includes(value)) saved.numbers.push(value);
    if (value > 10) saved.numberSeen = { ...saved.numberSeen, [value]: now() };
  }

  test('they come after 10, one after the other', () => {
    const saved = progress({});
    const fresh: number[] = [];
    for (let i = 0; i < lessons.length; i++) {
      const next = pickNumbers(saved, lessons)[0];
      fresh.push(next);
      play(saved, next);
    }
    expect(fresh).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 10, ...teens]);
  });

  test('when all are done, every one of them keeps coming back', () => {
    const saved = progress({});
    [...values.slice(1, 10), 0, ...values.slice(10)].forEach((value) => play(saved, value));
    const last = new Map<number, number>();
    for (let session = 1; session <= 200; session++) {
      for (const value of pickNumbers(saved, lessons)) {
        play(saved, value);
        last.set(value, session);
      }
    }
    for (const value of teens) expect([value, last.get(value)! > 180]).toEqual([value, true]);
  });

  test('one with a hard digit comes back, with that digit', () => {
    const saved = progress({});
    [...values.slice(1, 10), 0, 10, 11, 12].forEach((value) => play(saved, value));
    play(saved, 13, '3');
    expect(pickNumbers(saved, lessons)).toEqual([3, 13]);
  });

  test('without a date of its own the date of its digits counts', () => {
    const glyphs = { '1': easy(at(5)), '2': easy(at(6)), '3': easy(at(4)) };
    const saved = progress(glyphs, { numbers: [1, 2, 12, 13] });
    const some = lessons.filter(({ value }) => saved.numbers.includes(value));
    expect(pickNumbers(saved, some)).toEqual([13, 1]);
    saved.numberSeen = { '12': at(1) };
    expect(pickNumbers(saved, some)).toEqual([12, 13]);
  });
});

describe('only checked ones are offered as new', () => {
  const done = (...ids: string[]) => Object.fromEntries(ids.map((id) => [id, easy(at(1))]));
  const offeredIds = (saved: Progress, lessons: NumberLesson[], checked: string[]) =>
    offeredNumbers(saved, lessons, checked).map(({ value }) => value);
  const lessons = [0, 1, 2, 3, 4, 10].map((value) => ({
    value,
    glyphs: String(value).split(''),
    sound: '',
  }));

  test('an unchecked letter is passed over', () => {
    expect(offeredLetters(progress({}), ['K', 'J', 'C'], ['K', 'C'])).toEqual(['K', 'C']);
  });

  test('an unchecked letter stays when it is finished, not when it is only started', () => {
    const saved = progress({ ...done('J'), R: unfinished(at(1)) });
    expect(offeredLetters(saved, ['K', 'J', 'R'], ['K'])).toEqual(['K', 'J']);
  });

  test('numbers stop at the first unchecked one, whatever the order of the data', () => {
    const checked = ['0', '1', '2', '4'];
    expect(offeredIds(progress({}), lessons, checked)).toEqual([1, 2]);
    expect(offeredIds(progress({}), [...lessons].reverse(), checked)).toEqual([2, 1]);
  });

  test('a finished number stays, and does not open the ones after the stop', () => {
    const saved = progress({}, { numbers: [1, 4] });
    expect(offeredIds(saved, lessons, ['0', '1', '2'])).toEqual([1, 2, 4]);
  });

  test('a finished number no longer stops the ones after it', () => {
    const saved = progress({}, { numbers: [3] });
    expect(offeredIds(saved, lessons, ['0', '1', '2', '4'])).toEqual([0, 1, 2, 3, 4, 10]);
  });

  test('10 needs both of its digits checked', () => {
    const saved = progress({}, { numbers: [0, 1, 2, 3, 4] });
    expect(offeredIds(saved, lessons, ['1'])).not.toContain(10);
    expect(offeredIds(saved, lessons, ['0', '1'])).toContain(10);
  });
});

describe('words', () => {
  const word = (...glyphs: string[]): Word => ({ id: glyphs.join(''), glyphs, sound: '' });
  const tata = word('T', 'A', 'T', 'A');
  const atom = word('A', 'T', 'O', 'M');
  const konj = word('K', 'O', 'NJ');
  const done = (...ids: string[]) => Object.fromEntries(ids.map((id) => [id, easy(at(1))]));

  test('offers the first word that is not made yet and has all its letters done', () => {
    const glyphs = done('T', 'A', 'O', 'M');
    expect(nextWord(progress(glyphs), [konj, tata, atom])).toBe(tata);
    expect(nextWord(progress(glyphs, { words: ['TATA'] }), [konj, tata, atom])).toBe(atom);
  });

  test('when all are made it goes round again, the one made longest ago first', () => {
    const glyphs = done('T', 'A', 'O', 'M');
    expect(nextWord(progress(glyphs, { words: ['TATA', 'ATOM'] }), [tata, atom])).toBe(tata);
    expect(nextWord(progress(glyphs, { words: ['ATOM', 'TATA'] }), [tata, atom])).toBe(atom);
  });

  test('a word that is not possible yet does not hold up the others', () => {
    expect(nextWord(progress(done('T', 'A'), { words: ['TATA'] }), [tata, atom])).toBe(tata);
  });

  test('offers no word when a letter is missing or unfinished', () => {
    expect(nextWord(progress(done('T')), [tata])).toBeUndefined();
    expect(nextWord(progress({ ...done('T'), A: unfinished(at(1)) }), [tata])).toBeUndefined();
  });

  test('NJ is one letter, not N and J', () => {
    expect(nextWord(progress(done('K', 'O', 'N', 'J')), [konj])).toBeUndefined();
    expect(nextWord(progress(done('K', 'O', 'NJ')), [konj])).toBe(konj);
  });

  test('the made words are in the order of the list, without those that are not in it', () => {
    const saved = progress({}, { words: ['private', 'ATOM', 'TATA'] });
    expect(madeWords(saved, [tata, konj, atom])).toEqual([tata, atom]);
    expect(madeWords(progress({}, { words: ['private'] }), [tata])).toEqual([]);
  });
});
