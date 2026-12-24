import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';

import { voiceLines } from '../../content/voice-lines';
import { pickNext } from './pick';
import { recordings } from './recordings';

// Longer than any line. After it a line counts as over, so a voice that never reports its end
// cannot stop the lesson.
const LINE_LIMIT_MS = 6000;

let player: AudioPlayer | undefined;
let current = 0; // goes up with every say() and stop(), so an older line knows it was replaced
let endLine = () => {}; // ends the wait for the current line
const lastPlayed = new Map<string, number>();

/** Stops whatever Timo is saying. */
export function stop() {
  current++;
  endLine();
  player?.pause();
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

async function begin(id: string, end: () => void) {
  const sources = recordings.get(id);
  const line = voiceLines[id];
  if (sources) return play(id, sources);
  if (line && !line.recordedOnly) return speak(line.spoken ?? line.text, end);
  if (!line) console.warn(`Unknown voice line: ${id}`);
  end();
}

function play(id: string, sources: number[]) {
  const next = pickNext(sources.length, lastPlayed.get(id));
  lastPlayed.set(id, next);
  player ??= createPlayer();
  player.replace(sources[next]);
  player.play();
}

function createPlayer() {
  const created = createAudioPlayer();
  created.addListener('playbackStatusUpdate', ({ didJustFinish, error }) => {
    if (didJustFinish || error) endLine();
  });
  return created;
}

async function speak(text: string, end: () => void) {
  const line = current;
  const voices = await Speech.getAvailableVoicesAsync();
  // Without this check Android would read Croatian text with the device's own language.
  // Voices named '-network' send the text online, and the app is offline.
  const voice = voices.find(
    (v) => v.language.startsWith('hr') && !v.identifier.endsWith('-network'),
  );
  if (line !== current) return;
  if (!voice) return end();
  // 'hr', not 'hr-HR': expo-speech rejects a region here and uses the device language.
  Speech.speak(text, {
    language: 'hr',
    voice: voice.identifier,
    onDone: end,
    onStopped: end,
    onError: end,
  });
}
