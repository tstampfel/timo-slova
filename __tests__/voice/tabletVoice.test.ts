import { chooseVoice } from '../../src/voice/tabletVoice';

const voice = (identifier: string, language = 'hr-HR') => ({ identifier, language });
const hra = voice('hr-hr-x-hra-local');
const hrb = voice('hr-hr-x-hrb-local');
const other = voice('hr-hr-x-abc-local');
const english = voice('en-us-x-iol-local', 'en-US');

test.each([
  ['hra before all others', [english, other, hrb, hra], hra],
  ['hrb when there is no hra', [english, other, hrb], hrb],
  ['any other offline Croatian voice after that', [english, other], other],
])('chooses %s', (_, voices, expected) => {
  expect(chooseVoice(voices)).toBe(expected.identifier);
});

test.each([
  ['there are no voices', []],
  ['no voice is Croatian', [english]],
  ['the Croatian voice is online', [voice('hr-hr-x-hra-network')]],
  // The engine may use an online voice for this one.
  ['the Croatian voice does not say that it is offline', [voice('hr-HR-language')]],
])('chooses nothing when %s', (_, voices) => {
  expect(chooseVoice(voices)).toBeUndefined();
});
