import { voiceLines } from '../../content/voice-lines';
import type { Glyph } from '../types';
import type { Scene } from './scene';

/**
 * What the bubble shows while Timo says a line. The line of a number is the bare word, because
 * counting puts it in the middle of a sentence. Alone in the bubble it is "Jedan!".
 */
export function bubbleText({ kind, sound }: Glyph, line: string): string | undefined {
  const text = voiceLines[line]?.text;
  if (kind !== 'digit' || line !== sound) return text;
  return `${text[0].toUpperCase()}${text.slice(1)}!`;
}

/**
 * The line for the bubble. After Timo and the child have drawn together he may say nothing new, but
 * the child writes alone again, so the bubble goes back to `normal`.
 */
export function bubbleLine(line: string, { busy }: Scene, normal: string): string {
  return line === 'help-together' && busy !== 'together' ? normal : line;
}
