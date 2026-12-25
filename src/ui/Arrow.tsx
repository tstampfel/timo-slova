import { StyleSheet, View } from 'react-native';

const SIZE = 34;
const UNIT = SIZE / 24; // drawn on a 24 x 24 grid, like the icons
const LINE = 2.6 * UNIT;
const HEAD = Math.hypot(6, 6); // from the tip back, up or down

/**
 * The arrow of "Dalje", and of the pages of the album. Views and not an Icon: a Skia canvas shows
 * its drawing a moment after the text beside it.
 */
export function Arrow({ color = '#FFFFFF' }: { color?: string }) {
  return (
    <View style={styles.box}>
      <View style={[styles.line, { backgroundColor: color }, bar(12, 12, 14, 0)]} />
      <View style={[styles.line, { backgroundColor: color }, bar(16, 9, HEAD, 45)]} />
      <View style={[styles.line, { backgroundColor: color }, bar(16, 15, HEAD, -45)]} />
    </View>
  );
}

/** A line around its middle. The round ends stick out, as on the icons. */
function bar(x: number, y: number, length: number, degrees: number) {
  const width = length * UNIT + LINE;
  return {
    left: x * UNIT - width / 2,
    top: y * UNIT - LINE / 2,
    width,
    transform: [{ rotate: `${degrees}deg` }],
  };
}

const styles = StyleSheet.create({
  box: { width: SIZE, height: SIZE },
  line: {
    position: 'absolute',
    height: LINE,
    borderRadius: LINE / 2,
  },
});
