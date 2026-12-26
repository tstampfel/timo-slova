import { sumLine, sumLines, voiceLines } from '../../content/voice-lines';

const WORDS = [
  ...['nula', 'jedan', 'dva', 'tri', 'četiri', 'pet', 'šest', 'sedam', 'osam', 'devet', 'deset'],
  // These come with the numbers 11 to 20.
  ...['jedanaest', 'dvanaest', 'trinaest', 'četrnaest', 'petnaest', 'šesnaest', 'sedamnaest'],
  ...['osamnaest', 'devetnaest', 'dvadeset'],
];

test.each([
  [1, 1, 'Jedan i još jedan.', 'Jedan plus jedan je dva!'],
  [2, 1, 'Dva i još jedan.', 'Dva plus jedan je tri!'],
  [2, 3, 'Dva i još tri.', 'Dva plus tri je pet!'],
  [4, 2, 'Četiri i još dva.', 'Četiri plus dva je šest!'],
  [6, 4, 'Šest i još četiri.', 'Šest plus četiri je deset!'],
  [10, 1, 'Deset i još jedan.', 'Deset plus jedan je jedanaest!'],
  [12, 5, 'Dvanaest i još pet.', 'Dvanaest plus pet je sedamnaest!'],
  [10, 10, 'Deset i još deset.', 'Deset plus deset je dvadeset!'],
])('%i + %i has its own full sentences', (first, second, question, answer) => {
  const lines = sumLines(WORDS);
  expect(lines[`${sumLine(first, second)}-ask`]).toEqual({
    text: `${first} i još ${second}. Dodirni brojeve!`,
    spoken: `${question} Dodirni brojeve!`,
  });
  expect(lines[sumLine(first, second)]).toEqual({ text: answer });
});

test('every sum up to 20 has both lines with the right words, and the question hides the result', () => {
  const lines = sumLines(WORDS);
  expect(Object.keys(lines)).toHaveLength(2 * 190);
  for (let first = 1; first < 20; first++) {
    for (let second = 1; first + second <= 20; second++) {
      const words = lines[sumLine(first, second)].text.toLowerCase().replace('!', '').split(' ');
      expect(words).toEqual([WORDS[first], 'plus', WORDS[second], 'je', WORDS[first + second]]);
      expect(lines[`${sumLine(first, second)}-ask`].text.match(/\d+/g)).toEqual([
        String(first),
        String(second),
      ]);
    }
  }
});

// The rule of recordings.test.ts, which sees only the numbers that the app has.
test('all line IDs, with the sums up to 20, stay different as Android resource names', () => {
  const ids = Object.keys({ ...voiceLines, ...sumLines(WORDS) });
  for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/);
  expect(new Set(ids.map((id) => id.replaceAll('-', ''))).size).toBe(ids.length);
});

test('the app has the lines for every sum of the numbers that it has', () => {
  const words = WORDS.filter((_, value) => voiceLines[`number-${value}`]);
  expect(words.length).toBeGreaterThanOrEqual(11);
  expect(voiceLines).toMatchObject(sumLines(words));
});
