import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';

import { voiceLines } from '../../content/voice-lines';
import { pickNext } from './pick';
import { recordings } from './recordings';

let player: AudioPlayer | undefined;
let current = 0; // goes up with every say() and stop(), so an older line knows it was replaced
const lastPlayed = new Map<string, number>();

/** Stops whatever Timo is saying. */
export function stop() {
  current++;
  player?.pause();
  Speech.stop().catch(() => {});
}

/** Says a line and stops the one before it. Never throws: with no way to say it, Timo is silent. */
export async function say(id: string): Promise<void> {
  try {
    stop();
    const sources = recordings.get(id);
    const line = voiceLines[id];
    if (sources) play(id, sources);
    else if (!line) console.warn(`Unknown voice line: ${id}`);
    else if (!line.recordedOnly) await speak(line.spoken ?? line.text);
  } catch (error) {
    console.warn(`Could not say ${id}`, error);
  }
}

function play(id: string, sources: number[]) {
  const next = pickNext(sources.length, lastPlayed.get(id));
  lastPlayed.set(id, next);
  player ??= createAudioPlayer();
  player.replace(sources[next]);
  player.play();
}

async function speak(text: string) {
  const line = current;
  const voices = await Speech.getAvailableVoicesAsync();
  // Without this check Android would read Croatian text with the device's own language.
  // Voices named '-network' send the text online, and the app is offline.
  const voice = voices.find(
    (v) => v.language.startsWith('hr') && !v.identifier.endsWith('-network'),
  );
  if (!voice || line !== current) return;
  // 'hr', not 'hr-HR': expo-speech rejects a region here and uses the device language.
  Speech.speak(text, { language: 'hr', voice: voice.identifier });
}
