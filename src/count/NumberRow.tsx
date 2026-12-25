import { StyleSheet, Text, View } from 'react-native';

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
          style={[styles.tile, value === missing && styles.gap, i < lit && styles.lit]}
        >
          {value !== missing && <Text style={styles.number}>{value}</Text>}
        </View>
      ))}
    </View>
  );
}

export const ROW_HEIGHT = 164;

const styles = StyleSheet.create({
  board: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around', // the same places as the pegs: see pegCentres
    height: ROW_HEIGHT,
    borderWidth: 6,
    borderRadius: 36,
    borderColor: '#34495A',
    backgroundColor: '#C3D0D8',
  },
  tile: {
    width: 120,
    height: 120,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  gap: { borderWidth: 5, borderStyle: 'dashed', borderColor: '#34495A' },
  lit: { backgroundColor: '#FFC533' },
  number: { fontFamily: 'Baloo2_700Bold', fontSize: 84, lineHeight: 108, color: '#12304A' },
});
