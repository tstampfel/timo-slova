import type { Voice } from 'expo-speech';

// The robot voice: the tablet's own voice, made deeper. 1 is normal. The owner picks both by ear.
export const PITCH = 0.6;
export const RATE = 0.9;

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
