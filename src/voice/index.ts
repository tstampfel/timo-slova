import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';

import { RATE, voiceLines } from '../../content/voice-lines';
import { pickNext } from './pick';
import { recordings } from './recordings';
import { chooseVoice, PITCH } from './tabletVoice';

// Longer than any line of the tablet voice. After it a line counts as over, so a voice that never
// reports its end cannot stop the lesson. A recording may be longer: it goes on while it plays.
const LINE_LIMIT_MS = 6000;
const STILL_PLAYING_MS = 250;
// How often to ask whether the tablet voice has gone quiet, for a voice that never reports its end.
const QUIET_CHECK_MS = 100;

// The two pauses in the sentence of a letter: "O" ... "kao" ... "oko!". Either the silence between
// separate parts, in milliseconds, or 'commas': the tablet voice reads "O, kao, oko!" in one go. It
// needs a moment to start each part, so what is heard is longer than the number here.
export type Pauses = number | 'commas';
export const SHORT_PAUSE = 50;
export const LONG_PAUSE = 200;
// The one place that decides for all letters. To be judged by ear on the try-out screen.
const PAUSES: Pauses = SHORT_PAUSE;

let player: AudioPlayer | undefined; // one per recording, so a late end belongs to its own line
let current = 0; // goes up with every say() and stop(), so an older line knows it was replaced
let endLine = () => {}; // ends the wait for the current line, or for the current part of it
const lastPlayed = new Map<string, number>();

/** Stops whatever Timo is saying. Never throws. */
export function stop() {
  current++;
  endLine();
  stopRecording();
  Speech.stop().catch(() => {});
}

function stopRecording() {
  const old = player;
  player = undefined;
  try {
    old?.pause();
    old?.release();
  } catch (error) {
    console.warn('Could not stop a recording', error);
  }
}

/**
 * Says a line and stops the one before it. Resolves when the line is over: said, stopped, or not
 * possible to say. Never rejects. Only the try-out screen passes its own pauses.
 */
export async function say(id: string, pauses: Pauses = PAUSES): Promise<void> {
  stop();
  const line = current;
  const own = recordings.get(id);
  if (own) return part(id, async (end) => play(id, own, end));
  const text = voiceLines[id];
  if (!text) return console.warn(`Unknown voice line: ${id}`);
  if (text.recordedOnly) return;

  const gap = pauses === 'commas' ? SHORT_PAUSE : pauses;
  const pause = () => part(id, async (end) => void setTimeout(end, gap));
  let words = text.spoken ?? text.text;

  const { withSound } = text;
  const sound = withSound && recordings.get(withSound.sound);
  if (sound) {
    await part(withSound.sound, async (end) =>
      play(withSound.sound, sound, (failed) => {
        // Only after the whole sound: "kao torta!" makes no sense after a broken one.
        if (!failed) words = withSound.spoken;
        end();
      }),
    );
    if (line !== current) return;
    await pause();
    if (line !== current) return;
    stopRecording(); // from here isSpeaking() asks the tablet voice
  }

  const parts = splitAtKao(words);
  const spoken = pauses === 'commas' ? [parts.join(', ')] : parts;
  for (const [i, next] of spoken.entries()) {
    if (i > 0) await pause();
    if (line !== current) return;
    await part(id, (end) => speak(next, text.rate, end));
    if (line !== current) return;
  }
}

/** "O kao oko!" is "O", "kao" and "oko!". Only the sentences of the letters have a "kao". */
function splitAtKao(words: string): string[] {
  return words.split(/\s*\b(kao)\s+/).filter(Boolean);
}

/** Starts something and waits until it calls `end`, is stopped, fails or takes too long. */
function part(id: string, start: (end: () => void) => Promise<void>): Promise<void> {
  return new Promise((resolve) => {
    let limit = setTimeout(function check() {
      if (player?.playing) limit = setTimeout(check, STILL_PLAYING_MS);
      else end();
    }, LINE_LIMIT_MS);
    const end = () => {
      clearTimeout(limit);
      if (endLine === end) endLine = () => {};
      resolve();
    };
    endLine = end;
    start(end).catch((error) => {
      console.warn(`Could not say ${id}`, error);
      end();
    });
  });
}

/** Says the lines one after the other. A new line, a new list or stop() ends the whole list. */
export async function sayAll(ids: string[], onLine?: (id: string) => void): Promise<void> {
  for (const id of ids) {
    const over = say(id);
    const line = current;
    onLine?.(id);
    await over;
    if (line !== current) return;
  }
}

/** Whether a recording or the tablet voice can be heard now. */
export async function isSpeaking(): Promise<boolean> {
  return player ? player.playing : Speech.isSpeakingAsync();
}

function play(id: string, sources: number[], end: (failed: boolean) => void) {
  const next = pickNext(sources.length, lastPlayed.get(id));
  lastPlayed.set(id, next);
  player = createAudioPlayer(sources[next]);
  player.addListener('playbackStatusUpdate', ({ didJustFinish, error }) => {
    if (didJustFinish || error) end(!!error);
  });
  player.play();
}

async function speak(words: string, rate = RATE, end: () => void) {
  const line = current;
  const voices = await Speech.getAvailableVoicesAsync();
  // Without a Croatian voice Android would read the text with the device's own language.
  const voice = chooseVoice(voices);
  if (line !== current) return;
  if (!voice) return end();
  // 'hr', not 'hr-HR': expo-speech rejects a region here and uses the device language.
  Speech.speak(words, {
    language: 'hr',
    voice,
    // On every call, because Android keeps the last values.
    pitch: PITCH,
    rate,
    onDone: end,
    onStopped: end,
    onError: end,
  });
  endWhenQuiet(end).catch(() => {}); // then the time limit ends it
}

/**
 * Ends a part when the tablet voice was heard and is quiet at two checks in a row. A voice that has
 * not started yet is quiet too, so that alone is not the end.
 */
async function endWhenQuiet(end: () => void) {
  let heard = false;
  let quiet = 0;
  while (true) {
    await new Promise((resolve) => setTimeout(resolve, QUIET_CHECK_MS));
    if (endLine !== end) return; // the part ended during the wait
    if (await Speech.isSpeakingAsync()) {
      heard = true;
      quiet = 0;
    } else if (heard && ++quiet === 2) end();
  }
}
