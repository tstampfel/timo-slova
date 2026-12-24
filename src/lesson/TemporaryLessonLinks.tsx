import { Link } from 'expo-router';
import { StyleSheet, View } from 'react-native';

/** TEMPORARY way into the lessons until the letters map exists. #13 removes this file. */
export function TemporaryLessonLinks() {
  return (
    <View style={styles.row}>
      {['I', 'T', 'O'].map((glyph) => (
        <Link
          key={glyph}
          href={{ pathname: '/lesson/[glyph]', params: { glyph } }}
          style={styles.link}
        >
          {glyph}
        </Link>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { position: 'absolute', bottom: 160, alignSelf: 'center', flexDirection: 'row', gap: 24 },
  link: {
    width: 88,
    height: 88,
    borderRadius: 24,
    textAlign: 'center',
    fontFamily: 'Baloo2_700Bold',
    fontSize: 48,
    lineHeight: 88,
    color: '#12304A',
    backgroundColor: '#FFFFFF',
  },
});
