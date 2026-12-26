import { busLine, busLines, sumLines, takingLines, voiceLines } from '../../content/voice-lines';

const words = Array.from({ length: 21 }, (_, value) => voiceLines[`number-${value}`].text);
const lines = busLines(words);

test.each([
  [1, 'Jedan ulazi!', 'Jedan izlazi!'],
  [2, 'Dva ulaze!', 'Dva izlaze!'],
  [3, 'Tri ulaze!', 'Tri izlaze!'],
  [4, 'Četiri ulaze!', 'Četiri izlaze!'],
  [5, 'Pet ulazi!', 'Pet izlazi!'],
  [6, 'Šest ulazi!', 'Šest izlazi!'],
  [10, 'Deset ulazi!', 'Deset izlazi!'],
  [12, 'Dvanaest ulazi!', 'Dvanaest izlazi!'],
  [14, 'Četrnaest ulazi!', 'Četrnaest izlazi!'],
  [20, 'Dvadeset ulazi!', 'Dvadeset izlazi!'],
])('%i in and out', (count, getIn, getOut) => {
  expect(lines[busLine(count)]).toEqual({ text: getIn });
  expect(lines[busLine(-count)]).toEqual({ text: getOut });
});

test('the app has every line of the game', () => {
  for (const change of [-3, -2, -1, 1, 2, 3]) expect(voiceLines).toHaveProperty(busLine(change));
  expect(voiceLines['bus-how-many'].text).toBe('Koliko ih je sad?');
});

// The rule of recordings.test.ts, together with the other sums.
test('the line IDs stay different as Android resource names', () => {
  const ids = Object.keys({ ...voiceLines, ...sumLines(words), ...takingLines(words), ...lines });
  for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/);
  expect(new Set(ids.map((id) => id.replaceAll('-', ''))).size).toBe(ids.length);
});
