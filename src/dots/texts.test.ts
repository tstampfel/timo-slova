import { voiceLines } from '../../content/voice-lines';
import { PICTURE_IDS } from './pictures';
import { dotsBubble, dotsLines } from './texts';

const whole = Array.from({ length: 6 }, (_, reached) => ({ picture: 'house', dots: 5, reached }));

test('Timo says each number, and at the end what it is', () => {
  const said = whole.map(dotsLines);
  expect(said).toEqual([
    ['connect-dots'],
    ['number-1'],
    ['number-2'],
    ['number-3'],
    ['number-4'],
    ['number-5', 'dots-house'],
  ]);
  for (const id of said.flat()) expect(voiceLines).toHaveProperty(id);
});

test('every place in every picture has its lines and its bubble, with and without help', () => {
  for (const picture of PICTURE_IDS) {
    for (const dots of [5, 6, 7, 8, 9, 10]) {
      for (let reached = 0; reached <= dots; reached++) {
        for (const help of [false, true]) {
          const at = { picture, dots, reached, help };
          for (const id of dotsLines(at)) expect(voiceLines).toHaveProperty(id);
          expect(dotsBubble(at)).toMatch(/!$/);
        }
      }
    }
  }
});

test('help before the first dot names dot 1, and a finished picture needs none', () => {
  const at = { picture: 'house', dots: 10, help: true };
  expect(dotsLines({ ...at, reached: 0 })).toEqual(['dots-from-1']);
  expect(dotsLines({ ...at, reached: 10 })).toEqual(['number-10', 'dots-house']);
  expect(dotsBubble({ ...at, reached: 10 })).toBe('Bravo! To je kuća!');
});

test('after lines in vain Timo names the dot where the child stands', () => {
  for (let reached = 1; reached <= 9; reached++) {
    const at = { picture: 'house', dots: 10, reached, help: true };
    expect(dotsLines(at)).toEqual([`dots-from-${reached}`]);
    expect(dotsBubble(at)).toBe(`Kreni od broja ${reached}!`);
  }
});

test('the bubble says where to go', () => {
  expect(whole.map(dotsBubble)).toEqual([
    'Spoji točke! Kreni od broja 1!',
    'Jedan! Sad povuci do 2!',
    'Dva! Sad povuci do 3!',
    'Tri! Sad povuci do 4!',
    'Četiri! Sad povuci do 5!',
    'Bravo! To je kuća!',
  ]);
});
