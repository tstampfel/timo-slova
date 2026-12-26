import { voiceLines } from '../../content/voice-lines';
import { LETTER_ORDER } from '../engine/session';
import { FOODS } from './foods';

const food = (word: string) => FOODS.find((one) => one.word === word);

test('every letter has a picture, so every finished one can be asked', () => {
  expect(LETTER_ORDER.filter((id) => !FOODS.some(({ letter }) => letter === id))).toEqual([]);
});

test('every word is there once, and the private word never', () => {
  const all = FOODS.map(({ word }) => word);
  expect(new Set(all).size).toBe(all.length);
  expect(all).not.toContain('private');
});

test('LJ, NJ and DŽ are one letter', () => {
  expect(food('LJULJAČKA')?.letter).toBe('LJ');
  expect(food('NJUŠKA')?.letter).toBe('NJ');
  expect(food('DŽIP')?.letter).toBe('DŽ');
  expect(food('DŽEP')?.letter).toBe('DŽ');
  expect(food('LAV')?.letter).toBe('L');
});

test('a tap says only the word, never the sound it starts with', () => {
  for (const { word, line } of FOODS) {
    expect([word, voiceLines[line]?.text]).toEqual([
      word,
      `${word[0]}${word.slice(1).toLowerCase()}!`,
    ]);
  }
});
