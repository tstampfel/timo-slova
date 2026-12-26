import { letters } from '../../content/letters';
import { words } from '../../content/words';
import type { Food } from '../engine/hungryRobot';
import { wordLine } from '../lesson/scene';

// Pictures that also look like another word: TIMO is a rocket, NJUŠKA a pig, LJULJAČKA
// and DŽEP have a robot.
const UNCLEAR = [
  ...['TATA', 'MAMA', 'TIMO', 'ATOM', 'MAMUT', 'JAJE', 'VOĆE', 'GOL', 'DŽIP'],
  ...['KIT', 'SAT', 'FEN'], // riba, budilica, sušilo
  ...['EKRAN', 'NOS', 'ĐAK', 'NJUŠKA', 'LJULJAČKA', 'DŽEP'],
];

const magic = words
  .filter(({ id }) => id !== 'private')
  .map(({ id, glyphs, sound }) => ({ word: id, letter: glyphs[0], line: sound }));

const rewards = letters
  .map(({ id, words: [word] }) => ({
    word,
    letter: id,
    line: wordLine(word).replace('word-', 'picture-'),
  }))
  .filter(({ word }) => !magic.some((one) => one.word === word));

/** The scenes of the magic words and the reward pictures, never the private word. */
export const FOODS: Food[] = [...magic, ...rewards].map((food) => ({
  ...food,
  unclear: UNCLEAR.includes(food.word),
}));
