import { numbers } from '../../content/numbers';
import { voiceLines } from '../../content/voice-lines';

// Every text and line of the counting screen. `placed` is the number of cogs on the board.

const ZERO_LINE = 'count-zero';

const word = (value: number) => voiceLines[numbers[value].sound].text;

export function titleText(value: number): string {
  return word(value).toUpperCase();
}

export function sideText(value: number): string {
  if (value === 0) return `Ovo je broj 0!\n${voiceLines[ZERO_LINE].text}`;
  return voiceLines[`count-${value}`].text;
}

/** 3 is "Jedan, dva, tri". */
function countedWords(upTo: number): string {
  return readWords(Array.from({ length: upTo }, (_, i) => i + 1));
}

/** 3, 4 is "Tri, četiri". */
export function readWords(values: number[]): string {
  const words = values.map(word).join(', ');
  return words[0].toUpperCase() + words.slice(1);
}

export function bubbleText(value: number, placed: number): string {
  if (value === 0) return 'Nula!';
  if (placed === 0) return `Stavi ${value} ${value === 1 ? 'kotačić' : 'kotačića'}!`;
  const counted = countedWords(placed);
  return placed === value ? `${counted}! Bravo!` : `${counted}… Još!`;
}

/** What Timo says when this many cogs are on the board: voice line IDs, said in order. */
export function countLines(value: number, placed: number): string[] {
  if (value === 0) return [ZERO_LINE];
  if (placed === 0) return [`count-${value}`];
  const { sound } = numbers[placed];
  return placed === value ? [sound, 'bravo'] : [sound];
}
