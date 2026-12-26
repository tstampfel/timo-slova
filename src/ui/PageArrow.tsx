import { Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';

import { Arrow } from './Arrow';

type Props = { to: 'back' | 'next'; onPress: () => void; style: StyleProp<ViewStyle> };

/** Turns a page. `style` has its place. */
export function PageArrow({ to, onPress, style }: Props) {
  const back = to === 'back';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={back ? 'Prethodna stranica' : 'Sljedeća stranica'}
      onPress={onPress}
      style={({ pressed }) => [styles.arrow, style, pressed && styles.pressed]}
    >
      <View style={back && styles.toLeft}>
        <Arrow color="#12304A" />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  arrow: {
    position: 'absolute',
    width: 80,
    height: 80,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  pressed: { transform: [{ scale: 0.96 }] },
  toLeft: { transform: [{ rotate: '180deg' }] },
});
