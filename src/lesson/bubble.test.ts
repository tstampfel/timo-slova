import { letters } from '../../content/letters';
import { digits } from '../../content/numbers';
import { voiceLines } from '../../content/voice-lines';
import { bubbleText } from './bubble';

test('the number of a digit is written like the other lines', () => {
  expect(digits.map((digit) => bubbleText(digit, digit.sound)).sort()).toEqual(
    [
      ...['Nula!', 'Jedan!', 'Dva!', 'Tri!', 'Četiri!'],
      ...['Pet!', 'Šest!', 'Sedam!', 'Osam!', 'Devet!'],
    ].sort(),
  );
});

test('the voice and the counting words keep the plain number', () => {
  for (const { sound } of digits) {
    expect(voiceLines[sound]).toEqual({ text: expect.stringMatching(/^[a-zčš]+$/) });
  }
});

test('all other lines are shown as they are', () => {
  for (const id of ['bravo', 'step-help', 'ten-written']) {
    expect(bubbleText(digits[0], id)).toBe(voiceLines[id].text);
  }
  for (const letter of letters) {
    expect(bubbleText(letter, letter.sound)).toBe(voiceLines[letter.sound].text);
  }
  expect(bubbleText(digits[0], 'no-such-line')).toBeUndefined();
});
