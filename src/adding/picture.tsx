import { Group } from '@shopify/react-native-skia';
import { StyleSheet, Text, View } from 'react-native';

import { Cog } from '../count/Cog';
import { StillCanvas } from '../ui/StillCanvas';

const COGS = [
  { x: 34, color: '#FFC533' },
  { x: 92, color: '#FFC533' },
  { x: 208, color: '#7FE3D0' },
];

/** The picture on the card of "Stroj za zbrajanje". */
export const TwoAndOne = () => (
  <View style={styles.sum}>
    <StillCanvas style={styles.cogs} pointerEvents="none">
      {COGS.map(({ x, color }) => (
        <Group key={x} transform={[{ translateX: x }, { translateY: 45 }, { scale: 0.62 }]}>
          <Cog color={color} />
        </Group>
      ))}
    </StillCanvas>
    <Text style={styles.plus}>+</Text>
  </View>
);

const styles = StyleSheet.create({
  sum: { width: 242, height: 90 },
  cogs: { width: 242, height: 90 },
  plus: {
    position: 'absolute',
    left: 125,
    top: 5,
    width: 50,
    textAlign: 'center',
    fontFamily: 'Baloo2_700Bold',
    fontSize: 60,
    lineHeight: 80,
    color: '#F0563F',
  },
});
