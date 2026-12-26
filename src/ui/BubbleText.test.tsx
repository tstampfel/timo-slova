import { voiceLines } from '../../content/voice-lines';
import { bubbleLines } from './BubbleText';

// A space that does not break is written as "_" here.
const shown = (text: string) => bubbleLines(text).replaceAll('\u00A0', '_');

test.each([
  ['2 i još 3. Dodirni brojeve!', '2 i još 3.\nDodirni_brojeve!'],
  ['Miš je pojeo 2 sira. Koliko ih je ostalo?', 'Miš je pojeo 2 sira.\nKoliko ih je_ostalo?'],
  ['Gladan sam! Što počinje na „Sss”?', 'Gladan sam!\nŠto počinje na_„Sss”?'],
  ['Pet! Sad povuci do 6!', 'Pet!\nSad povuci do_6!'],
  ['Novo slovo! Dodirni ga!', 'Novo slovo!\nDodirni_ga!'],
])('each sentence of "%s" starts on a new line', (text, lines) => {
  expect(shown(text)).toBe(lines);
});

test('no word stands alone on the last line', () => {
  expect(shown('Njam, njam! Bravo!')).toBe('Njam, njam!_Bravo!');
  expect(shown('Napiši slovo, dobit ćeš dasku!')).toBe('Napiši slovo, dobit ćeš_dasku!');
  expect(shown('Jedan plus jedanaest je dvanaest!')).toBe('Jedan plus jedanaest je_dvanaest!');
  expect(shown('Bravo!')).toBe('Bravo!');
});

test('the spoken line of a sum has no line break', () => {
  expect(voiceLines['sum-2-plus-3-ask']).toEqual({
    text: '2 i još 3. Dodirni brojeve!',
    spoken: 'Dva i još tri. Dodirni brojeve!',
  });
});
