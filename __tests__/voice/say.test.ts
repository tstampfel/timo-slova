import { createAudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';

import { VOWEL_RATE } from '../../content/voice-lines';
import type * as LinesModule from '../../content/voice-lines';
import type * as VoiceModule from '../../src/voice';
import type * as AfterSpeechModule from '../../src/voice/afterSpeech';

const mockCalls: string[] = [];
const mockRecordings = new Map<string, number[]>();
let mockVoices: () => Promise<{ identifier: string; language: string }[]>;

jest.mock('../../src/voice/recordings', () => ({ recordings: mockRecordings }));
// Lines end at once, unless a test takes over with `mockLinesEnd = false`.
let mockLinesEnd = true;
let mockPauseFails = false;
let mockPlaying = false;
let mockSpeaking = async () => true; // what the tablet voice answers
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
      get playing() {
        return mockPlaying;
      },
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
  isSpeakingAsync: jest.fn(() => mockSpeaking()),
}));

const croatian = { identifier: 'hr-hr-x-hra-local', language: 'hr-HR' };
const english = { identifier: 'en-us-x-iol-local', language: 'en-US' };

let voice: typeof VoiceModule;
let afterSpeech: typeof AfterSpeechModule.afterSpeech;
let voiceLines: typeof LinesModule.voiceLines; // the ones this test's voice module reads

beforeEach(() => {
  jest.clearAllMocks();
  mockCalls.length = 0;
  mockRecordings.clear();
  mockLinesEnd = true;
  mockPauseFails = false;
  mockPlaying = false;
  mockSpeaking = async () => true;
  mockVoices = async () => [english, croatian];
  // A fresh module per test: it remembers the player, the voice and the last recording.
  jest.isolateModules(() => {
    voice = jest.requireActual('../../src/voice');
    ({ afterSpeech } = jest.requireActual('../../src/voice/afterSpeech'));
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
test('a slow vowel does not slow the next line', async () => {
  await voice.sayAll(['bravo', 'sound-o', 'word-torta'], () => {});
  const options = jest.mocked(Speech.speak).mock.calls.map((call) => call[1]);
  expect(options.map((option) => option?.rate)).toEqual([1, VOWEL_RATE, 1]);
  expect(options.map((option) => option?.pitch)).toEqual([1, 1, 1]);
});

test('only the five vowels have their own rate, and it is the same one', () => {
  const withRate = Object.entries(voiceLines).filter(([, line]) => line.rate !== undefined);
  expect(withRate.map(([id]) => id).sort()).toEqual([
    'sound-a',
    'sound-e',
    'sound-i',
    'sound-o',
    'sound-u',
  ]);
  for (const [, line] of withRate) expect(line.rate).toBe(VOWEL_RATE);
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

test('"T kao TORTA!" is read as the word only without a recording of the sound', async () => {
  await voice.say('word-torta');
  expect(mockCalls.filter((call) => /^(speak|load)/.test(call))).toEqual(['speak Torta!']);
});

test('"T kao TORTA!" is the recorded sound and then "kao torta!"', async () => {
  mockRecordings.set('sound-t', [7]);
  await voice.say('word-torta');
  expect(mockCalls.filter((call) => /^(speak|load)/.test(call))).toEqual([
    'load 7',
    'speak kao',
    'speak torta!',
  ]);
});

test('"T kao TORTA!" plays its own recording', async () => {
  mockRecordings.set('word-torta', [7]).set('sound-t', [8]);
  await voice.say('word-torta');
  expect(mockCalls.slice(-2)).toEqual(['load 7', 'play']);
  expect(Speech.speak).not.toHaveBeenCalled();
});

test('vowel words are read in three parts, in normal spelling, also when the sound is recorded', async () => {
  mockRecordings.set('sound-i', [7]).set('sound-o', [8]);
  await voice.say('word-iglu');
  await voice.say('word-oko');
  expect(mockCalls.filter((call) => call.startsWith('speak'))).toEqual([
    'speak I',
    'speak kao',
    'speak iglu!',
    'speak O',
    'speak kao',
    'speak oko!',
  ]);
  expect(createAudioPlayer).not.toHaveBeenCalled();
});

test('only the sentences of the letters have pauses', () => {
  for (const [id, { text, spoken = text }] of Object.entries(voiceLines)) {
    if (!id.startsWith('word-')) expect(spoken).not.toMatch(/\bkao\b/);
  }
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

  test('a long recording is played to its end, and only then comes the next line', async () => {
    mockRecordings.set('count-4', [7]);
    mockPlaying = true;
    jest.useFakeTimers();
    const list = follow(voice.sayAll(['count-4', 'bravo']));
    await jest.advanceTimersByTimeAsync(9_000);
    expect(mockCalls).not.toContain('speak Bravo!');
    mockPlayerStatus({ didJustFinish: true });
    await jest.advanceTimersByTimeAsync(0);
    expect(mockCalls).toContain('speak Bravo!');
    expect(list.ended).toBe(false);
    jest.useRealTimers();
  });

  test('a long recording that goes quiet without reporting its end is over', async () => {
    mockRecordings.set('count-4', [7]);
    mockPlaying = true;
    jest.useFakeTimers();
    const line = follow(voice.say('count-4'));
    await jest.advanceTimersByTimeAsync(9_000);
    expect(line.ended).toBe(false);
    mockPlaying = false;
    await jest.advanceTimersByTimeAsync(250);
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

describe('a recorded sound and then its word', () => {
  const GAP = 300; // longer than the real one, which the owner tunes by ear
  const endSpeech = () => (mockSpeech.onDone as () => void)();

  beforeEach(() => {
    jest.useFakeTimers();
    mockLinesEnd = false;
    mockRecordings.set('sound-c', [7]);
  });
  afterEach(() => {
    voice.stop();
    jest.useRealTimers();
  });

  const wait = (ms: number) => jest.advanceTimersByTimeAsync(ms);
  const heard = () => mockCalls.filter((call) => /^(speak|load)/.test(call));

  function follow(line: Promise<void>) {
    const seen = { ended: false };
    line.then(() => (seen.ended = true));
    return seen;
  }

  test('the word waits for the end of the sound, and the line for the end of the word', async () => {
    const line = follow(voice.say('word-cvijet'));
    await wait(1000);
    expect(heard()).toEqual(['load 7']);
    mockPlayerStatus({ didJustFinish: true });
    await wait(GAP);
    expect(heard()).toEqual(['load 7', 'speak kao']);
    await wait(1000); // still saying "kao"
    expect(heard()).toHaveLength(2);
    endSpeech();
    await wait(GAP);
    expect(heard()).toEqual(['load 7', 'speak kao', 'speak cvijet!']);
    expect(line.ended).toBe(false);
    endSpeech();
    await wait(0);
    expect(line.ended).toBe(true);
  });

  test('a list tells about it once, so the screen shows the same text for all parts', async () => {
    const lines: string[] = [];
    const list = follow(voice.sayAll(['word-cvijet', 'super'], (id) => lines.push(id)));
    mockPlayerStatus({ didJustFinish: true });
    await wait(GAP);
    endSpeech();
    await wait(GAP);
    expect(heard().at(-1)).toBe('speak cvijet!');
    expect(lines).toEqual(['word-cvijet']);
    endSpeech();
    await wait(0);
    expect(lines).toEqual(['word-cvijet', 'super']);
    expect(list.ended).toBe(false);
  });

  test('the word counts as speaking, so the button waits for it', async () => {
    voice.say('word-cvijet');
    mockPlayerStatus({ didJustFinish: true });
    await wait(GAP);
    expect(await voice.isSpeaking()).toBe(true);
  });

  test('said again, it is the whole sentence again', async () => {
    mockLinesEnd = true;
    for (let i = 0; i < 2; i++) {
      const line = follow(voice.say('word-cvijet'));
      await wait(2 * GAP);
      expect(line.ended).toBe(true);
    }
    const sentence = ['load 7', 'speak kao', 'speak cvijet!'];
    expect(heard()).toEqual([...sentence, ...sentence]);
  });

  test.each([
    ['during the sound', () => {}],
    ['in the gap', () => mockPlayerStatus({ didJustFinish: true })],
  ])('stop %s ends the line, and the word is never said', async (_, before) => {
    const line = follow(voice.say('word-cvijet'));
    before();
    await wait(0);
    voice.stop();
    await wait(0);
    expect(line.ended).toBe(true);
    await wait(10_000);
    expect(heard()).toEqual(['load 7']);
    expect(mockCalls).toContain('release');
  });

  test.each([
    ['during the sound', () => {}],
    ['in the gap', () => mockPlayerStatus({ didJustFinish: true })],
  ])('a new line %s replaces all parts', async (_, before) => {
    voice.say('word-cvijet');
    before();
    await wait(0);
    voice.say('super');
    await wait(10_000);
    expect(heard()).toEqual(['load 7', 'speak Super!']);
  });

  test('stop during the word stops the speech and ends the line', async () => {
    const line = follow(voice.say('word-cvijet'));
    mockPlayerStatus({ didJustFinish: true });
    await wait(GAP);
    mockCalls.length = 0;
    voice.stop();
    await wait(0);
    expect(mockCalls).toEqual(['stop speech']);
    expect(line.ended).toBe(true);
  });

  test('when the sound fails in the middle, only the word is said', async () => {
    const line = follow(voice.say('word-cvijet'));
    mockPlayerStatus({ didJustFinish: false, error: null });
    await wait(200);
    mockPlayerStatus({ didJustFinish: false, error: 'broken file' });
    await wait(GAP);
    expect(heard()).toEqual(['load 7', 'speak Cvijet!']);
    expect(line.ended).toBe(false);
    (mockSpeech.onDone as () => void)();
    await wait(0);
    expect(line.ended).toBe(true);
  });

  test('when the sound cannot be played at all, only the word is said', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.mocked(createAudioPlayer).mockImplementationOnce(() => {
      throw new Error('no audio');
    });
    voice.say('word-cvijet');
    await wait(GAP);
    expect(heard()).toEqual(['speak Cvijet!']);
    warn.mockRestore();
  });

  test('when the sound never reports its end, it is stopped and only the word is said', async () => {
    voice.say('word-cvijet');
    await wait(6000 + GAP);
    expect(heard()).toEqual(['load 7', 'speak Cvijet!']);
    expect(mockCalls.indexOf('release')).toBeLessThan(mockCalls.indexOf('speak Cvijet!'));
  });

  test('a vowel is three parts of the tablet voice with the same pauses', async () => {
    const lines: string[] = [];
    const list = follow(voice.sayAll(['word-oko'], (id) => lines.push(id)));
    await wait(1000);
    expect(heard()).toEqual(['speak O']);
    endSpeech();
    await wait(GAP);
    expect(heard()).toEqual(['speak O', 'speak kao']);
    endSpeech();
    await wait(GAP);
    expect(heard()).toEqual(['speak O', 'speak kao', 'speak oko!']);
    expect(list.ended).toBe(false);
    endSpeech();
    await wait(0);
    expect(list.ended).toBe(true);
    expect(lines).toEqual(['word-oko']);
    expect(voiceLines['word-oko'].text).toBe('O kao OKO!');
  });

  test.each(['word-oko', 'word-cvijet'])('both pauses of %s are as long as asked', async (id) => {
    voice.say(id, 700);
    await wait(0);
    if (id === 'word-oko') endSpeech();
    else mockPlayerStatus({ didJustFinish: true });
    for (const next of ['speak kao', id === 'word-oko' ? 'speak oko!' : 'speak cvijet!']) {
      await wait(690);
      expect(heard().at(-1)).not.toBe(next);
      await wait(20);
      expect(heard().at(-1)).toBe(next);
      endSpeech();
    }
  });

  test.each([
    ['the first', 1],
    ['the second', 2],
  ])('stop in %s pause ends the line, and the rest is never said', async (_, parts) => {
    const line = follow(voice.say('word-oko', 700));
    await wait(0);
    for (let i = 1; i < parts; i++) {
      endSpeech();
      await wait(700);
    }
    endSpeech();
    await wait(100);
    expect(line.ended).toBe(false);
    voice.stop();
    await wait(0);
    expect(line.ended).toBe(true);
    await wait(10_000);
    expect(heard()).toHaveLength(parts);
  });

  test('a new line in a pause replaces the rest of the sentence', async () => {
    voice.say('word-oko', 700);
    await wait(0);
    endSpeech();
    await wait(100);
    voice.say('super');
    await wait(10_000);
    expect(heard()).toEqual(['speak O', 'speak Super!']);
  });

  test('with commas the tablet voice says its part in one go', async () => {
    mockLinesEnd = true;
    voice.say('word-oko', 'commas');
    await wait(GAP);
    voice.say('word-cvijet', 'commas');
    await wait(GAP);
    expect(heard()).toEqual(['speak O, kao, oko!', 'load 7', 'speak kao, cvijet!']);
  });
});

describe('a tablet voice that never reports its end', () => {
  const PART = 600; // how long each part sounds
  let startsAfter: number;
  let spokenAt: number[];
  const speak = jest.mocked(Speech.speak);
  const normalSpeak = speak.getMockImplementation()!;

  beforeEach(() => {
    jest.useFakeTimers();
    mockLinesEnd = false;
    startsAfter = 0;
    spokenAt = [];
    speak.mockImplementation((text) => {
      mockCalls.push(`speak ${text}`);
      spokenAt.push(Date.now());
    });
    mockSpeaking = async () => {
      const time = Date.now() - spokenAt.at(-1)!;
      return time >= startsAfter && time < startsAfter + PART;
    };
  });
  afterEach(() => {
    voice.stop();
    speak.mockImplementation(normalSpeak);
    jest.useRealTimers();
  });

  const wait = (ms: number) => jest.advanceTimersByTimeAsync(ms);
  const heard = () => mockCalls.filter((call) => /^(speak|load)/.test(call));

  test.each([
    ['word-oko', ['speak O', 'speak kao', 'speak oko!']],
    ['word-cvijet', ['load 7', 'speak kao', 'speak cvijet!']],
  ])('%s comes without long gaps, and Dalje only after it', async (id, sentence) => {
    mockRecordings.set('sound-c', [7]);
    const next = jest.fn();
    afterSpeech(voice.say(id), next);
    if (id === 'word-cvijet') mockPlayerStatus({ didJustFinish: true });
    for (let ms = 0; ms < 3000 && heard().length < 3; ms += 50) await wait(50);
    expect(next).not.toHaveBeenCalled();
    expect(heard()).toEqual(sentence);
    spokenAt.slice(1).forEach((time, i) => expect(time - spokenAt[i]).toBeLessThan(PART + 400));
    await wait(PART - 50);
    expect(next).not.toHaveBeenCalled(); // still saying the word
    await wait(400);
    expect(next).toHaveBeenCalledTimes(1);
  });

  test('a slow start is not taken for the end', async () => {
    startsAfter = 2000;
    voice.say('word-oko');
    await wait(startsAfter + PART - 50);
    expect(heard()).toEqual(['speak O']);
    await wait(450);
    expect(heard()).toEqual(['speak O', 'speak kao']);
  });

  test('one quiet moment is not taken for the end', async () => {
    let checks = 0;
    mockSpeaking = async () => ++checks % 2 === 1;
    voice.say('word-oko');
    await wait(3000);
    expect(checks).toBeGreaterThan(4);
    expect(heard()).toEqual(['speak O']);
  });

  test('without an answer the time limit still ends the part', async () => {
    mockSpeaking = () => Promise.reject(new Error('no engine'));
    voice.say('word-oko');
    await wait(5900);
    expect(heard()).toEqual(['speak O']);
    await wait(300);
    expect(heard()).toEqual(['speak O', 'speak kao']);
  });

  test('stop also ends the checks', async () => {
    voice.say('word-oko');
    await wait(300);
    voice.stop();
    jest.mocked(Speech.isSpeakingAsync).mockClear(); // not even the check it was waiting for
    await wait(10_000);
    expect(Speech.isSpeakingAsync).not.toHaveBeenCalled();
    expect(heard()).toEqual(['speak O']);
  });
});
