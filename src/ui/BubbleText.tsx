import { type StyleProp, Text, type TextStyle } from 'react-native';

/**
 * What Timo's bubble shows: each sentence starts on a new line, and a long one is broken evenly. No
 * word stands alone on the last line, so a last sentence of one word, "Bravo!", stays where it is.
 */
export function bubbleLines(text: string): string {
  return text.replace(/([.!?]) (?=\S+ )/g, '$1\n').replace(/ (\S+)$/, '\u00A0$1'); // the last two words stay together
}

/** The text in Timo's bubble. Only for the eyes: what he says does not change. */
export function BubbleText({ text, style }: { text: string; style: StyleProp<TextStyle> }) {
  return (
    <Text style={style} textBreakStrategy="balanced">
      {bubbleLines(text)}
    </Text>
  );
}
