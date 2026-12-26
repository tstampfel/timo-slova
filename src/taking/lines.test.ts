import {
  eatenLine,
  sumLines,
  takingLine,
  takingLines,
  voiceLines,
} from '../../content/voice-lines';

const WORDS = [
  ...['nula', 'jedan', 'dva', 'tri', 'četiri', 'pet', 'šest', 'sedam', 'osam', 'devet', 'deset'],
  // These come with the numbers 11 to 20.
  ...['jedanaest', 'dvanaest', 'trinaest', 'četrnaest', 'petnaest', 'šesnaest', 'sedamnaest'],
  ...['osamnaest', 'devetnaest', 'dvadeset'],
];
const lines = takingLines(WORDS);

test.each([
  ...[[1, 'sir'] as const, [2, 'sira'] as const, [3, 'sira'] as const, [4, 'sira'] as const],
  ...Array.from({ length: 16 }, (_, i) => [i + 5, 'sireva'] as const),
])('the mouse has eaten %i %s', (eaten, form) => {
  expect(lines[eatenLine(eaten)]).toEqual({
    text: `Miš je pojeo ${eaten} ${form}. Koliko ih je ostalo?`,
    spoken: `Miš je pojeo ${WORDS[eaten]} ${form}. Koliko ih je ostalo?`,
  });
});

test.each([
  [5, 2, 'Pet minus dva je tri!'],
  [2, 1, 'Dva minus jedan je jedan!'],
  [4, 4, 'Četiri minus četiri je nula!'],
  [20, 9, 'Dvadeset minus devet je jedanaest!'],
])('%i - %i has its own full sentence', (all, eaten, text) => {
  expect(lines[takingLine(all, eaten)]).toEqual({ text });
});

test('there is a line for everything the mouse can take from up to 20 pieces', () => {
  expect(Object.keys(lines)).toHaveLength(20 + 210);
  for (let all = 1; all <= 20; all++) {
    for (let eaten = 1; eaten <= all; eaten++) {
      const words = lines[takingLine(all, eaten)].text.toLowerCase().replace('!', '').split(' ');
      expect(words).toEqual([WORDS[all], 'minus', WORDS[eaten], 'je', WORDS[all - eaten]]);
    }
  }
});

// The rule of recordings.test.ts, which sees only the numbers that the app has.
test('all line IDs, with those up to 20, stay different as Android resource names', () => {
  const ids = Object.keys({ ...voiceLines, ...sumLines(WORDS), ...lines });
  for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/);
  expect(new Set(ids.map((id) => id.replaceAll('-', ''))).size).toBe(ids.length);
});

test('the app has the lines for all numbers that it has', () => {
  const words = WORDS.filter((_, value) => voiceLines[`number-${value}`]);
  expect(words.length).toBeGreaterThanOrEqual(11);
  expect(voiceLines).toMatchObject(takingLines(words));
});
