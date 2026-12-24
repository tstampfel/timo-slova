import { numbers } from '../../content/numbers';
import { voiceLines } from '../../content/voice-lines';

// Every text and line of the counting screen. `placed` is the number of cogs on the board.

const ZERO_LINE = 'count-zero';

const word = (value: number) => voiceLines[numbers[value].sound].text;

export function titleText(value: number): string {
  return word(value).toUpperCase();
}

export function sideText(value: number): string {
  const intro = `Ovo je broj ${value}!`;
  if (value === 0) return `${intro}\n${voiceLines[ZERO_LINE].text}`;
  return `${intro} Sad stavi toliko kotačića na ploču.`;
}

export function bubbleText(value: number, placed: number): string {
  if (value === 0) return 'Nula!';
  if (placed === 0) return `Stavi ${value} ${value === 1 ? 'kotačić' : 'kotačića'}!`;
  const words = Array.from({ length: placed }, (_, i) => word(i + 1)).join(', ');
  const counted = words[0].toUpperCase() + words.slice(1);
  return placed === value ? `${counted}! Bravo!` : `${counted}… Još!`;
}

/** What Timo says when this many cogs are on the board: the voice line ID, or nothing. */
export function countSound(value: number, placed: number): string | undefined {
  if (value === 0) return ZERO_LINE;
  return placed === 0 ? undefined : numbers[placed].sound;
}
