import { StyleSheet, Text, View } from 'react-native';

import { BOARD, ROW, rowCentres } from './layout';

type Props = {
  row: number[];
  missing: number;
  lit: number; // this many numbers are yellow, from the left
};

/** Five numbers on a board like the one for the cogs. The missing one is an empty place. */
export function NumberRow({ row, missing, lit }: Props) {
  return (
    <View style={styles.board}>
      {row.map((value, i) => (
        <View
          key={value}
          style={[styles.tile, tileAt(i), value === missing && styles.gap, i < lit && styles.lit]}
        >
          {value !== missing && <Text style={styles.number}>{value}</Text>}
        </View>
      ))}
    </View>
  );
}

const TILE = 120;

const tileAt = (place: number) => ({
  left: rowCentres[place].x - TILE / 2,
  top: rowCentres[place].y - TILE / 2,
});

const styles = StyleSheet.create({
  board: {
    width: BOARD.width,
    height: ROW.height,
    borderWidth: ROW.border,
    borderRadius: 36,
    borderColor: '#34495A',
    backgroundColor: '#C3D0D8',
  },
  tile: {
    position: 'absolute',
    width: TILE,
    height: TILE,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  gap: { borderWidth: 5, borderStyle: 'dashed', borderColor: '#34495A' },
  lit: { backgroundColor: '#FFC533' },
  number: { fontFamily: 'Baloo2_700Bold', fontSize: 84, lineHeight: 108, color: '#12304A' },
});
