import type { Voice } from 'expo-speech';

// 1 is the normal voice. The owner listened on the tablet: deeper and slower is too robotic.
// The speed is set in content/voice-lines.ts.
export const PITCH = 1;

const FAVOURITES = ['hr-hr-x-hra-local', 'hr-hr-x-hrb-local'];

/** The app is offline. Voices that do not end in '-local' may send the text online. */
export const isOffline = (identifier: string) => identifier.endsWith('-local');

/** The voice Timo speaks with. Undefined without an offline Croatian voice: then he is silent. */
export function chooseVoice(voices: Pick<Voice, 'identifier' | 'language'>[]): string | undefined {
  const usable = voices
    .filter((voice) => voice.language.startsWith('hr') && isOffline(voice.identifier))
    .map((voice) => voice.identifier);
  return FAVOURITES.find((favourite) => usable.includes(favourite)) ?? usable[0];
}
