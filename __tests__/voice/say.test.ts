import { createAudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';

import type * as VoiceModule from '../../src/voice';

const mockCalls: string[] = [];
const mockRecordings = new Map<string, number[]>();
let mockVoices: () => Promise<{ identifier: string; language: string }[]>;

jest.mock('../../src/voice/recordings', () => ({ recordings: mockRecordings }));
jest.mock('expo-audio', () => ({
  createAudioPlayer: jest.fn(() => ({
    replace: (source: number) => mockCalls.push(`load ${source}`),
    play: () => mockCalls.push('play'),
    pause: () => mockCalls.push('pause'),
  })),
}));
jest.mock('expo-speech', () => ({
  getAvailableVoicesAsync: jest.fn(() => mockVoices()),
  speak: jest.fn((text: string) => mockCalls.push(`speak ${text}`)),
  stop: jest.fn(async () => {
    mockCalls.push('stop speech');
  }),
}));

const croatian = { identifier: 'hr-hr-x-hra-local', language: 'hr-HR' };
const english = { identifier: 'en-us-x-iol-local', language: 'en-US' };

let voice: typeof VoiceModule;

beforeEach(() => {
  jest.clearAllMocks();
  mockCalls.length = 0;
  mockRecordings.clear();
  mockVoices = async () => [english, croatian];
  // A fresh module per test: it remembers the player, the voice and the last recording.
  jest.isolateModules(() => {
    voice = jest.requireActual('../../src/voice');
  });
});

test('plays the recording and does not speak', async () => {
  mockRecordings.set('bravo', [7]);
  await voice.say('bravo');
  expect(mockCalls.slice(-2)).toEqual(['load 7', 'play']);
  expect(mockCalls.join()).not.toContain('speak');
});

test('never plays the same recording twice in a row', async () => {
  mockRecordings.set('bravo', [7, 8, 9]);
  for (let i = 0; i < 100; i++) await voice.say('bravo');
  const loads = mockCalls.filter((call) => call.startsWith('load'));
  expect(loads).toHaveLength(100);
  loads.slice(1).forEach((load, i) => expect(load).not.toBe(loads[i]));
});

test('reuses one player', async () => {
  mockRecordings.set('bravo', [7]);
  await voice.say('bravo');
  await voice.say('bravo');
  expect(createAudioPlayer).toHaveBeenCalledTimes(1);
});

test('without a recording, speaks the text with the Croatian voice', async () => {
  await voice.say('bravo');
  // 'hr', not 'hr-HR': expo-speech on Android falls back to the device language on a region tag.
  expect(Speech.speak).toHaveBeenCalledWith('Bravo!', {
    language: 'hr',
    voice: croatian.identifier,
  });
});

test('a recorded-only line without a recording makes no speech call', async () => {
  await voice.say('sound-t');
  expect(Speech.speak).not.toHaveBeenCalled();
});

test('a recorded-only line plays its recording', async () => {
  mockRecordings.set('sound-t', [7]);
  await voice.say('sound-t');
  expect(mockCalls.slice(-2)).toEqual(['load 7', 'play']);
});

test('"T kao TORTA!" is read as the word only, even when sound-t is recorded', async () => {
  await voice.say('word-torta');
  mockRecordings.set('sound-t', [7]);
  await voice.say('word-torta');
  expect(mockCalls.filter((call) => /^(speak|load)/.test(call))).toEqual([
    'speak Torta!',
    'speak Torta!',
  ]);
});

test('"T kao TORTA!" plays its own recording', async () => {
  mockRecordings.set('word-torta', [7]);
  await voice.say('word-torta');
  expect(mockCalls.slice(-2)).toEqual(['load 7', 'play']);
  expect(Speech.speak).not.toHaveBeenCalled();
});

test('vowel words are read in full, in normal spelling', async () => {
  await voice.say('word-iglu');
  await voice.say('word-oko');
  expect(mockCalls.filter((call) => call.startsWith('speak'))).toEqual([
    'speak I kao iglu!',
    'speak O kao oko!',
  ]);
});

test.each([
  ['no Croatian voice', async () => [english]],
  [
    'only an online Croatian voice',
    async () => [{ ...croatian, identifier: 'hr-hr-x-hra-network' }],
  ],
  ['no voices', async () => []],
  ['a broken speech engine', () => Promise.reject(new Error('no engine'))],
])('stays silent with %s', async (_, voices) => {
  mockVoices = voices;
  await expect(voice.say('bravo')).resolves.toBeUndefined();
  expect(Speech.speak).not.toHaveBeenCalled();
});

test('stays silent and warns on an unknown line', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  await voice.say('no-such-line');
  expect(Speech.speak).not.toHaveBeenCalled();
  expect(warn).toHaveBeenCalled();
  warn.mockRestore();
});

test('does not crash when a recording cannot be played', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockRecordings.set('bravo', [7]);
  jest.mocked(createAudioPlayer).mockImplementationOnce(() => {
    throw new Error('no audio');
  });
  await expect(voice.say('bravo')).resolves.toBeUndefined();
  warn.mockRestore();
});

test('a new line stops the recording and the speech before it', async () => {
  mockRecordings.set('bravo', [7]);
  await voice.say('bravo');
  mockCalls.length = 0;
  await voice.say('super');
  expect(mockCalls).toEqual(['pause', 'stop speech', 'speak Super!']);
  mockCalls.length = 0;
  await voice.say('bravo');
  expect(mockCalls).toEqual(['pause', 'stop speech', 'load 7', 'play']);
});

test('a line still looking for a voice is dropped when a new one starts', async () => {
  mockRecordings.set('bravo', [7]);
  const first = voice.say('super');
  const second = voice.say('bravo');
  await Promise.all([first, second]);
  expect(Speech.speak).not.toHaveBeenCalled();
  expect(mockCalls.at(-1)).toBe('play');
});

test('stop silences the current line and one still looking for a voice', async () => {
  const line = voice.say('super');
  voice.stop();
  await line;
  expect(Speech.speak).not.toHaveBeenCalled();
  expect(mockCalls.at(-1)).toBe('stop speech');
});
