import { voiceLines } from '../../content/voice-lines';

/**
 * Where the child is in a picture: how many of its `dots` are reached. With `help` Timo says where
 * to start.
 */
type At = { picture: string; dots: number; reached: number; help?: boolean };

/** The first line starts at dot 1, every other one at the dot reached last. */
const helpLine = (reached: number) => `dots-from-${Math.max(reached, 1)}`;

/** What Timo says when a dot is reached, or at the start: voice line IDs, said in order. */
export function dotsLines({ picture, dots, reached, help }: At): string[] {
  if (help && reached < dots) return [helpLine(reached)];
  if (reached === 0) return ['connect-dots'];
  const number = `number-${reached}`;
  return reached === dots ? [number, `dots-${picture}`] : [number];
}

/** "Pet! Sad povuci do 6!" Only the number is spoken. */
export function dotsBubble({ picture, dots, reached, help }: At): string {
  if (help && reached < dots) return voiceLines[helpLine(reached)].text;
  if (reached === 0) return voiceLines['connect-dots'].text;
  if (reached === dots) return voiceLines[`dots-${picture}`].text;
  const word = voiceLines[`number-${reached}`].text;
  return `${word[0].toUpperCase()}${word.slice(1)}! Sad povuci do ${reached + 1}!`;
}
