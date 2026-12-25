import { canSay } from '../../src/voice/canSay';

jest.mock('../../src/voice/recordings', () => ({ recordings: new Map([['sound-m', [1]]]) }));

test('a vowel can be said by the tablet voice, a consonant only with a recording', () => {
  expect(['sound-o', 'sound-m', 'sound-t'].map(canSay)).toEqual([true, true, false]);
});

test('a line that is not there cannot be said', () => {
  expect(canSay('sound-x')).toBe(false);
});
