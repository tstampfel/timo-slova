import { voiceLines } from '../../content/voice-lines';
import { recordings } from './recordings';

/** Whether a line can be heard: it has a recording, or the tablet voice may say it. */
export function canSay(id: string): boolean {
  return recordings.has(id) || (id in voiceLines && !voiceLines[id].recordedOnly);
}
