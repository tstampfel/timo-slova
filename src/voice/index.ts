import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';

import { RATE, type VoiceLine, voiceLines } from '../../content/voice-lines';
import { pickNext } from './pick';
import { recordings } from './recordings';
import { chooseVoice, PITCH } from './tabletVoice';

// Longer than any line of the tablet voice. After it a line counts as over, so a voice that never
// reports its end cannot stop the lesson. A recording may be longer: it goes on while it plays.
const LINE_LIMIT_MS = 6000;
const STILL_PLAYING_MS = 250;

// The silence between a recorded sound and its word: "C" ... "kao cvijet!". The tablet voice needs
// a moment to start as well, so what is heard is a little longer. To be judged by ear.
const SOUND_GAP_MS = 50;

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
 * possible to say. Never rejects.
 */
export async function say(id: string): Promise<void> {
  stop();
  const text = voiceLines[id];
  const withSound = text?.withSound;
  const sound = withSound && recordings.get(withSound.sound);
  if (!sound || recordings.has(id)) return part(id, (end) => begin(id, end));

  const line = current;
  let heard = false; // to its end; "kao torta!" makes no sense after a broken sound
  await part(withSound.sound, async (end) =>
    play(withSound.sound, sound, (failed) => {
      heard = !failed;
      end();
    }),
  );
  if (line !== current) return;
  await part(id, async (end) => void setTimeout(end, SOUND_GAP_MS));
  if (line !== current) return;
  stopRecording(); // from here isSpeaking() asks the tablet voice
  const words = heard ? { ...text, spoken: withSound.spoken } : text;
  return part(id, (end) => speak(words, end));
}

/** Starts something and waits until it calls `end`, is stopped, fails or takes too long. */
function part(id: string, start: (end: () => void) => Promise<void>): Promise<void> {
  return new Promise((resolve) => {
    let limit = setTimeout(function check() {
      if (player?.playing) limit = setTimeout(check, STILL_PLAYING_MS);
      else resolve();
    }, LINE_LIMIT_MS);
    const end = () => {
      clearTimeout(limit);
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

async function begin(id: string, end: () => void) {
  const sources = recordings.get(id);
  const line = voiceLines[id];
  if (sources) return play(id, sources, end);
  if (line && !line.recordedOnly) return speak(line, end);
  if (!line) console.warn(`Unknown voice line: ${id}`);
  end();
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

async function speak({ text, spoken, rate = RATE }: VoiceLine, end: () => void) {
  const line = current;
  const voices = await Speech.getAvailableVoicesAsync();
  // Without a Croatian voice Android would read the text with the device's own language.
  const voice = chooseVoice(voices);
  if (line !== current) return;
  if (!voice) return end();
  // 'hr', not 'hr-HR': expo-speech rejects a region here and uses the device language.
  Speech.speak(spoken ?? text, {
    language: 'hr',
    voice,
    // On every call, because Android keeps the last values.
    pitch: PITCH,
    rate,
    onDone: end,
    onStopped: end,
    onError: end,
  });
}
