import { voiceLines } from '../../content/voice-lines';
import {
  bubbleText,
  countLines,
  readWords,
  sideText,
  tensBubble,
  tensLines,
  tensReminder,
  titleText,
} from './texts';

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

test('numbers are read one after the other, also from 0', () => {
  expect(readWords([1])).toBe('Jedan');
  expect(readWords([0, 1, 2])).toBe('Nula, jedan, dva');
  expect(readWords([3, 4])).toBe('Tri, četiri');
});

test('each number of the game has its own full line of praise', () => {
  const praise = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((value) => voiceLines[`how-many-${value}`]?.text);
  expect(praise).toEqual([
    ...['Jedan! Bravo!', 'Dva! Bravo!', 'Tri! Bravo!', 'Četiri! Bravo!', 'Pet! Bravo!'],
    ...['Šest! Bravo!', 'Sedam! Bravo!', 'Osam! Bravo!', 'Devet! Bravo!'],
  ]);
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
  expect([1, 2].map((placed) => countLines(3, placed))).toEqual([['number-1'], ['number-2']]);
});

test('the last cog says its number and then "Bravo!"', () => {
  expect(countLines(3, 3)).toEqual(['number-3', 'bravo']);
  expect(countLines(1, 1)).toEqual(['number-1', 'bravo']);
});

test.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])('%i has its own full line before counting', (value) => {
  const [id] = countLines(value, 0);
  const word = voiceLines[`number-${value}`].text;
  expect(voiceLines[id]).toEqual({
    text: `Ovo je broj ${value}! Sad stavi toliko kotačića na ploču.`,
    spoken: `Ovo je broj ${word}! Sad stavi toliko kotačića na ploču.`,
  });
});

test('0 says its line at once', () => {
  expect(countLines(0, 0)).toEqual(['count-zero']);
  expect(voiceLines['count-zero']).toEqual({ text: 'Nula! Nema nijednog kotačića.' });
});

test('every number up to 10 has a voice line', () => {
  for (let placed = 1; placed <= 10; placed++) {
    expect(voiceLines).toHaveProperty(countLines(10, placed)[0]);
  }
});

const TEENS = [11, 12, 13, 14, 15, 16, 17, 18, 19];

test('13: the box is ten at once, then each cog says its number, and then the whole sentence', () => {
  expect([0, 1, 2, 3].map((tapped) => tensLines(13, tapped))).toEqual([
    ['count-13', 'number-10'],
    ['number-11'],
    ['number-12'],
    ['number-13', 'tens-13'],
  ]);
  expect([0, 1, 2, 3].map((tapped) => tensBubble(13, tapped))).toEqual([
    'Ovo je broj 13! Dodirni ostale kotačiće!',
    'Jedanaest… Još!',
    'Dvanaest… Još!',
    'Deset i još tri: trinaest!',
  ]);
});

test('20 is two boxes', () => {
  expect(tensLines(20, 0)).toEqual(['count-20', 'number-10']);
  expect(tensLines(20, 10)).toEqual(['number-20', 'tens-20']);
  expect(tensBubble(20, 10)).toBe('Dva puta deset: dvadeset!');
  expect(voiceLines['count-20'].text).toBe('Ovo je broj 20! Dodirni i drugu kutiju!');
});

test.each(TEENS)('%i has its own full lines with the right words', (value) => {
  const word = (of: number) => voiceLines[`number-${of}`].text;
  const task = voiceLines[tensReminder(value)].text;
  expect(voiceLines[`count-${value}`]).toEqual({
    text: `Ovo je broj ${value}! ${task}`,
    spoken: `Ovo je broj ${word(value)}! ${task}`,
  });
  expect(voiceLines[`tens-${value}`].text).toBe(`Deset i još ${word(value - 10)}: ${word(value)}!`);
});

test('the reminder fits one cog, several cogs and the second box', () => {
  expect([11, 12, 19, 20].map((value) => voiceLines[tensReminder(value)].text)).toEqual([
    'Dodirni još jedan kotačić!',
    'Dodirni ostale kotačiće!',
    'Dodirni ostale kotačiće!',
    'Dodirni i drugu kutiju!',
  ]);
});
