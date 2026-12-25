import { isSpeaking } from '../../src/voice';
import { afterSpeech } from '../../src/voice/afterSpeech';

jest.mock('../../src/voice', () => ({ isSpeaking: jest.fn() }));

const speaking = jest.mocked(isSpeaking);
const onOver = jest.fn();
let end: () => void;
let said: Promise<void>;

beforeEach(() => {
  jest.useFakeTimers();
  onOver.mockClear();
  speaking.mockReset().mockResolvedValue(false);
  said = new Promise((resolve) => (end = resolve));
});
afterEach(() => jest.useRealTimers());

const wait = (ms: number) => jest.advanceTimersByTimeAsync(ms);

test('it is over as soon as everything is said, also after a long line', async () => {
  speaking.mockResolvedValue(true);
  afterSpeech(said, onOver);
  await wait(8000);
  expect(onOver).not.toHaveBeenCalled();
  end();
  await wait(0);
  expect(onOver).toHaveBeenCalledTimes(1);
  await wait(10_000);
  expect(onOver).toHaveBeenCalledTimes(1);
});

test('short breaks between the lines do not end it', async () => {
  afterSpeech(said, onOver);
  for (let line = 0; line < 3; line++) {
    speaking.mockResolvedValue(true);
    await wait(1000);
    speaking.mockResolvedValue(false);
    await wait(1500);
  }
  expect(onOver).not.toHaveBeenCalled();
});

test('without a voice the lines are over at once, and it takes 3 seconds', async () => {
  end();
  afterSpeech(said, onOver);
  await wait(2900);
  expect(onOver).not.toHaveBeenCalled();
  await wait(100);
  expect(onOver).toHaveBeenCalledTimes(1);
});

test('a voice that never reports its end: 3 seconds after it went quiet', async () => {
  speaking.mockResolvedValue(true);
  afterSpeech(said, onOver);
  await wait(1000);
  speaking.mockResolvedValue(false);
  await wait(2900);
  expect(onOver).not.toHaveBeenCalled();
  await wait(100);
  expect(onOver).toHaveBeenCalledTimes(1);
});

test.each<[string, () => Promise<boolean>]>([
  ['fails', () => Promise.reject(new Error('no speech engine'))],
  ['never answers', () => new Promise(() => {})],
])('when asking the voice %s, it still takes only 3 seconds', async (_, answer) => {
  speaking.mockImplementation(answer);
  afterSpeech(said, onOver);
  await wait(3000);
  expect(onOver).toHaveBeenCalledTimes(1);
});

test('nothing happens after it is cancelled', async () => {
  speaking.mockResolvedValue(true);
  const cancel = afterSpeech(said, onOver);
  await wait(1000);
  cancel();
  end();
  await wait(10_000);
  expect(onOver).not.toHaveBeenCalled();
});
