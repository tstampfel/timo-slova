import { voiceLines } from '../../content/voice-lines';
import { moreQuestion, startMore } from '../engine/whoHasMore';
import { bubbleLines } from '../ui/BubbleText';

jest.mock('@react-native-async-storage/async-storage', () => ({}));

const lines = (['more', 'less'] as const).flatMap((ask) =>
  [0, 4].map((at) => moreQuestion(startMore(Array(5).fill({ left: 2, right: 1, ask }), at))),
);

test('the bubble shows the word that counts in capital letters', () => {
  const shown = lines.map((ids) => bubbleLines(ids.map((id) => voiceLines[id].text).join(' ')));
  expect(shown.map((text) => text.replaceAll('\u00A0', ' '))).toEqual([
    'Dodirni gdje ima VIŠE!',
    'Dodirni gdje ima VIŠE!\nAko ih je isto, dodirni ISTO!',
    'Dodirni gdje ima MANJE!',
    'Dodirni gdje ima MANJE!\nAko ih je isto, dodirni ISTO!',
  ]);
});

test('the tablet voice gets no capital words, which it would spell', () => {
  for (const id of lines.flat()) {
    expect(voiceLines[id].spoken).toBeDefined();
    expect(voiceLines[id].spoken).not.toMatch(/\p{Lu}{2}/u);
  }
});
