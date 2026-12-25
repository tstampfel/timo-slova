import { voiceLines } from '../../content/voice-lines';
import type { Glyph } from '../types';

/**
 * What the bubble shows while Timo says a line. The line of a number is the bare word, because
 * counting puts it in the middle of a sentence. Alone in the bubble it is "Jedan!".
 */
export function bubbleText({ kind, sound }: Glyph, line: string): string | undefined {
  const text = voiceLines[line]?.text;
  if (kind !== 'digit' || line !== sound) return text;
  return `${text[0].toUpperCase()}${text.slice(1)}!`;
}
