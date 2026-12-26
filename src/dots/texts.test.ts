import { voiceLines } from '../../content/voice-lines';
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
