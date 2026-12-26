import { feedLines, voiceLines } from '../../content/voice-lines';

const words = Array.from({ length: 21 }, (_, value) => voiceLines[`number-${value}`].text);
const lines = feedLines(words);

test('each number from 1 to 20 has the right form', () => {
  expect(Object.keys(lines)).toHaveLength(20);
  expect(lines['feed-1']).toEqual({
    text: 'Daj mi 1 zupčanik!',
    spoken: 'Daj mi jedan zupčanik!',
  });
  for (let value = 2; value <= 20; value++) {
    expect(lines[`feed-${value}`]).toEqual({
      text: `Daj mi ${value} zupčanika!`,
      spoken: `Daj mi ${words[value]} zupčanika!`,
    });
  }
});

test('the app has every line of the game', () => {
  expect(voiceLines).toMatchObject(lines);
  expect(voiceLines['feed-hungry'].text).toBe('Još sam gladan!');
  for (const id of ['feed-too-many', 'feed-tap-done', 'hungry-yum']) {
    expect(voiceLines).toHaveProperty(id);
  }
});

// The rule of recordings.test.ts, together with the other lines.
test('the line IDs stay different as Android resource names', () => {
  const ids = Object.keys(voiceLines);
  for (const id of Object.keys(lines)) expect(id).toMatch(/^[a-z0-9-]+$/);
  expect(new Set(ids.map((id) => id.replaceAll('-', ''))).size).toBe(ids.length);
});
