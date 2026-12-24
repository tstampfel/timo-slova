import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';

import { RATE, type VoiceLine, voiceLines } from '../../content/voice-lines';
import { pickNext } from './pick';
import { recordings } from './recordings';
import { chooseVoice, PITCH } from './tabletVoice';

// Longer than any line. After it a line counts as over, so a voice that never reports its end
// cannot stop the lesson.
const LINE_LIMIT_MS = 6000;

let player: AudioPlayer | undefined; // one per recording, so a late end belongs to its own line
let current = 0; // goes up with every say() and stop(), so an older line knows it was replaced
let endLine = () => {}; // ends the wait for the current line
const lastPlayed = new Map<string, number>();

/** Stops whatever Timo is saying. Never throws. */
export function stop() {
  current++;
  endLine();
  const old = player;
  player = undefined;
  try {
    old?.pause();
    old?.release();
  } catch (error) {
    console.warn('Could not stop a recording', error);
  }
  Speech.stop().catch(() => {});
}

/**
 * Says a line and stops the one before it. Resolves when the line is over: said, stopped, or not
 * possible to say. Never rejects.
 */
export function say(id: string): Promise<void> {
  stop();
  return new Promise((resolve) => {
    const limit = setTimeout(resolve, LINE_LIMIT_MS);
    const end = () => {
      clearTimeout(limit);
      resolve();
    };
    endLine = end;
    begin(id, end).catch((error) => {
      console.warn(`Could not say ${id}`, error);
      end();
    });
  });
}

/** Says the lines one after the other. A new line, a new list or stop() ends the whole list. */
export async function sayAll(ids: string[], onLine: (id: string) => void): Promise<void> {
  for (const id of ids) {
    const over = say(id);
    const line = current;
    onLine(id);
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

function play(id: string, sources: number[], end: () => void) {
  const next = pickNext(sources.length, lastPlayed.get(id));
  lastPlayed.set(id, next);
  player = createAudioPlayer(sources[next]);
  player.addListener('playbackStatusUpdate', ({ didJustFinish, error }) => {
    if (didJustFinish || error) end();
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
