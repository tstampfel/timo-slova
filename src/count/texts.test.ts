import { voiceLines } from '../../content/voice-lines';
import { bubbleText, countSound, sideText, titleText } from './texts';

test.each([
  [1, 'Stavi 1 kotačić!'],
  [2, 'Stavi 2 kotačića!'],
  [5, 'Stavi 5 kotačića!'],
  [10, 'Stavi 10 kotačića!'],
])('the bubble for %i asks for that many cogs', (value, text) => {
  expect(bubbleText(value, 0)).toBe(text);
});

test('the bubble counts along and praises at the end', () => {
  expect([1, 2, 3].map((placed) => bubbleText(3, placed))).toEqual([
    'Jedan… Još!',
    'Jedan, dva… Još!',
    'Jedan, dva, tri! Bravo!',
  ]);
  expect(bubbleText(1, 1)).toBe('Jedan! Bravo!');
  expect(bubbleText(10, 10)).toBe(
    'Jedan, dva, tri, četiri, pet, šest, sedam, osam, devet, deset! Bravo!',
  );
});

test('0 has its own texts and asks for no cogs', () => {
  expect(bubbleText(0, 0)).toBe('Nula!');
  expect(sideText(0)).toBe('Ovo je broj 0!\nNula! Nema nijednog kotačića.');
});

test('the other numbers ask for that many cogs beside the card', () => {
  expect(sideText(3)).toBe('Ovo je broj 3! Sad stavi toliko kotačića na ploču.');
});

test('the title is the number word in capitals', () => {
  expect([titleText(4), titleText(6), titleText(0)]).toEqual(['ČETIRI', 'ŠEST', 'NULA']);
});

test('each cog says its own number', () => {
  expect([1, 2, 3].map((placed) => countSound(3, placed))).toEqual([
    'number-1',
    'number-2',
    'number-3',
  ]);
});

test('nothing is said before the first cog', () => {
  expect(countSound(3, 0)).toBeUndefined();
});

test('0 says its line at once', () => {
  expect(countSound(0, 0)).toBe('count-zero');
  expect(voiceLines['count-zero']).toEqual({ text: 'Nula! Nema nijednog kotačića.' });
});

test('every number up to 10 has a voice line', () => {
  for (let placed = 1; placed <= 10; placed++) {
    expect(voiceLines).toHaveProperty(countSound(10, placed)!);
  }
});
