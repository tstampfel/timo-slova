import { Group } from '@shopify/react-native-skia';
import { StyleSheet, Text, View } from 'react-native';

import { Cog } from '../count/Cog';
import { Icon } from '../ui/Icon';
import { LOUDSPEAKER } from '../ui/ListenButton';
import { StillCanvas } from '../ui/StillCanvas';
import { WordScene } from '../word/WordScene';

// The pictures on the cards of the games. Each one fits into 340 x 180.

/** "Slušaj i napiši" */
export const Loudspeaker = () => <Icon paths={LOUDSPEAKER} size={130} color="#F0563F" />;

/** "Moje riječi": the scene of a word, as in the album. */
export const Whale = () => (
  <View style={styles.whale}>
    <WordScene word="KIT" finished still />
  </View>
);

/** "Koliko ih je?" */
export const CogsToCount = () => (
  <View style={styles.row}>
    <StillCanvas style={styles.cogs} pointerEvents="none">
      {[42, 126, 210].map((x) => (
        <Group key={x} transform={[{ translateX: x }, { translateY: 45 }, { scale: 0.92 }]}>
          <Cog />
        </Group>
      ))}
    </StillCanvas>
    <Text style={[styles.text, styles.question]}>?</Text>
  </View>
);

/** "Koji nedostaje?" */
export const RowWithGap = () => (
  <View style={styles.row}>
    {['1', '2', '', '4'].map((number) => (
      <View key={number} style={[styles.tile, number === '' && styles.gap]}>
        <Text style={styles.text}>{number || '?'}</Text>
      </View>
    ))}
  </View>
);

const styles = StyleSheet.create({
  whale: { width: 290 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cogs: { width: 252, height: 90 },
  text: { fontFamily: 'Baloo2_700Bold', fontSize: 52, lineHeight: 68, color: '#12304A' },
  question: { fontSize: 80, lineHeight: 104, color: '#F0563F' },
  tile: {
    width: 68,
    height: 84,
    borderWidth: 5,
    borderColor: '#34495A',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  gap: { borderStyle: 'dashed', backgroundColor: '#FFC533' },
});
