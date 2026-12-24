import { createAudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';

import type * as LinesModule from '../../content/voice-lines';
import type * as VoiceModule from '../../src/voice';

const mockCalls: string[] = [];
const mockRecordings = new Map<string, number[]>();
let mockVoices: () => Promise<{ identifier: string; language: string }[]>;

jest.mock('../../src/voice/recordings', () => ({ recordings: mockRecordings }));
// Lines end at once, unless a test takes over with `mockLinesEnd = false`.
let mockLinesEnd = true;
let mockPauseFails = false;
let mockPlayerStatus: (status: { didJustFinish: boolean; error?: string | null }) => void;
let mockSpeech: Speech.SpeechOptions;
jest.mock('expo-audio', () => ({
  createAudioPlayer: jest.fn((source: number) => {
    mockCalls.push(`load ${source}`);
    return {
      addListener: (_: string, listener: typeof mockPlayerStatus) => (mockPlayerStatus = listener),
      play: () => {
        mockCalls.push('play');
        if (mockLinesEnd) mockPlayerStatus({ didJustFinish: true });
      },
      pause: () => {
        mockCalls.push('pause');
        if (mockPauseFails) throw new Error('player is gone');
      },
      release: () => mockCalls.push('release'),
    };
  }),
}));
jest.mock('expo-speech', () => ({
  getAvailableVoicesAsync: jest.fn(() => mockVoices()),
  speak: jest.fn((text: string, options: Speech.SpeechOptions) => {
    mockCalls.push(`speak ${text}`);
    mockSpeech = options;
    if (mockLinesEnd) (options.onDone as () => void)();
  }),
  stop: jest.fn(async () => {
    mockCalls.push('stop speech');
  }),
}));

const croatian = { identifier: 'hr-hr-x-hra-local', language: 'hr-HR' };
const english = { identifier: 'en-us-x-iol-local', language: 'en-US' };

let voice: typeof VoiceModule;
let voiceLines: typeof LinesModule.voiceLines; // the ones this test's voice module reads

beforeEach(() => {
  jest.clearAllMocks();
  mockCalls.length = 0;
  mockRecordings.clear();
  mockLinesEnd = true;
  mockPauseFails = false;
  mockVoices = async () => [english, croatian];
  // A fresh module per test: it remembers the player, the voice and the last recording.
  jest.isolateModules(() => {
    voice = jest.requireActual('../../src/voice');
    ({ voiceLines } = jest.requireActual('../../content/voice-lines'));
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

test('releases the player of the recording before', async () => {
  mockRecordings.set('bravo', [7]);
  await voice.say('bravo');
  await voice.say('bravo');
  expect(mockCalls.filter((call) => /^(load|release)/.test(call))).toEqual([
    'load 7',
    'release',
    'load 7',
  ]);
});

test('without a recording, speaks the text with the Croatian voice', async () => {
  await voice.say('bravo');
  // 'hr', not 'hr-HR': expo-speech on Android falls back to the device language on a region tag.
  expect(Speech.speak).toHaveBeenCalledWith(
    'Bravo!',
    expect.objectContaining({ language: 'hr', voice: croatian.identifier }),
  );
});

// Android keeps the last pitch and rate, so a call without them could sound different.
test('every spoken line gets the normal pitch and rate', async () => {
  await voice.sayAll(['bravo', 'sound-o', 'word-torta'], () => {});
  const options = jest.mocked(Speech.speak).mock.calls.map((call) => call[1]);
  expect(options).toHaveLength(3);
  for (const option of options) expect(option).toMatchObject({ pitch: 1, rate: 1 });
});

test('a sound with its own rate does not slow the next line', async () => {
  voiceLines['sound-o'].rate = 0.5;
  await voice.sayAll(['bravo', 'sound-o', 'sound-i', 'word-torta'], () => {});
  const options = jest.mocked(Speech.speak).mock.calls.map((call) => call[1]);
  expect(options.map((option) => option?.rate)).toEqual([1, 0.5, 1, 1]);
  expect(options.map((option) => option?.pitch)).toEqual([1, 1, 1, 1]);
});

test('only single sounds may have their own rate', () => {
  const withRate = Object.keys(voiceLines).filter((id) => voiceLines[id].rate !== undefined);
  expect(withRate.filter((id) => !id.startsWith('sound-'))).toEqual([]);
});

test('a vowel sound is read long, not as a single letter', async () => {
  await voice.sayAll(['sound-i', 'sound-o', 'sound-a', 'sound-e', 'sound-u'], () => {});
  expect(mockCalls.filter((call) => call.startsWith('speak'))).toEqual([
    'speak Iii',
    'speak Ooo',
    'speak Aaa',
    'speak Eee',
    'speak Uuu',
  ]);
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
  [
    'a Croatian voice that may be online',
    async () => [{ ...croatian, identifier: 'hr-HR-language' }],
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
  expect(mockCalls).toEqual(['pause', 'release', 'stop speech', 'speak Super!']);
  mockCalls.length = 0;
  await voice.say('bravo');
  expect(mockCalls).toEqual(['stop speech', 'load 7', 'play']);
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

describe('the end of a line', () => {
  beforeEach(() => {
    mockLinesEnd = false;
  });
  afterEach(() => voice.stop()); // no time limit left running

  /** Lets everything run that is not waiting for the line. */
  const settle = () => new Promise((resolve) => setImmediate(resolve));

  function follow(line: Promise<void>) {
    const seen = { ended: false };
    line.then(() => (seen.ended = true));
    return seen;
  }

  test('a recording ends when it has been played', async () => {
    mockRecordings.set('bravo', [7]);
    const line = follow(voice.say('bravo'));
    mockPlayerStatus({ didJustFinish: false, error: null });
    await settle();
    expect(line.ended).toBe(false);
    mockPlayerStatus({ didJustFinish: true });
    await settle();
    expect(line.ended).toBe(true);
  });

  test('a recording that cannot be read ends at once', async () => {
    mockRecordings.set('bravo', [7]);
    const line = follow(voice.say('bravo'));
    mockPlayerStatus({ didJustFinish: false, error: 'unreadable' });
    await settle();
    expect(line.ended).toBe(true);
  });

  test.each(['onDone', 'onStopped', 'onError'] as const)('speech ends with %s', async (event) => {
    const line = follow(voice.say('bravo'));
    await settle();
    expect(line.ended).toBe(false);
    (mockSpeech[event] as () => void)();
    await settle();
    expect(line.ended).toBe(true);
  });

  test('stop and a new line both end the line before', async () => {
    const first = follow(voice.say('bravo'));
    const second = follow(voice.say('super'));
    await settle();
    expect([first.ended, second.ended]).toEqual([true, false]);
    voice.stop();
    await settle();
    expect(second.ended).toBe(true);
  });

  test.each([
    ['the line never reports its end', undefined],
    ['the tablet never lists its voices', () => new Promise<never>(() => {})],
  ])('a time limit ends it when %s', async (_, voices) => {
    if (voices) mockVoices = voices;
    jest.useFakeTimers();
    const line = follow(voice.say('bravo'));
    await jest.advanceTimersByTimeAsync(5_900);
    expect(line.ended).toBe(false);
    await jest.advanceTimersByTimeAsync(200);
    expect(line.ended).toBe(true);
    jest.useRealTimers();
  });

  test('a list says one line after the other and tells which one it is', async () => {
    const heard: string[] = [];
    const list = follow(voice.sayAll(['bravo', 'super'], (id) => heard.push(id)));
    await settle();
    expect(heard).toEqual(['bravo']);
    (mockSpeech.onDone as () => void)();
    await settle();
    expect(heard).toEqual(['bravo', 'super']);
    expect(list.ended).toBe(false);
    (mockSpeech.onDone as () => void)();
    await settle();
    expect(list.ended).toBe(true);
    expect(mockCalls.filter((call) => call.startsWith('speak'))).toEqual([
      'speak Bravo!',
      'speak Super!',
    ]);
  });

  test('a late end of an old recording does not end the new line', async () => {
    mockRecordings.set('bravo', [7]).set('super', [8]);
    voice.say('bravo');
    const lateEnd = mockPlayerStatus;
    const line = follow(voice.say('super'));
    lateEnd({ didJustFinish: true });
    await settle();
    expect(line.ended).toBe(false);
  });

  test('a list goes on when the recording before cannot be stopped', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockLinesEnd = true;
    mockPauseFails = true;
    mockRecordings.set('bravo', [7]).set('super', [8]);
    await expect(voice.sayAll(['bravo', 'super'], () => {})).resolves.toBeUndefined();
    expect(mockCalls).toContain('load 8');
    expect(() => voice.stop()).not.toThrow();
    warn.mockRestore();
  });

  test('a list skips a silent line', async () => {
    voice.sayAll(['sound-t', 'step-trace'], () => {});
    await settle();
    expect(mockCalls.at(-1)).toBe('speak Kreni od žute točke!');
  });

  test.each([
    ['a new list', () => voice.sayAll(['great'], () => {})],
    ['stop', () => voice.stop()],
  ])('%s ends the old list, and its other lines are never said', async (_, interrupt) => {
    const list = follow(voice.sayAll(['bravo', 'super'], () => {}));
    await settle();
    interrupt();
    await settle();
    expect(list.ended).toBe(true);
    expect(mockCalls).not.toContain('speak Super!');
  });
});
