import { type ReactNode, useEffect } from 'react';
import { Pressable, type StyleProp, StyleSheet, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

/** In "Ako ih je isto, dodirni ISTO!" the last word comes about this long after the start. */
const NAMED_AFTER_MS = 1100;

type Props = {
  label: string;
  place: { left: number; top: number };
  glows: boolean;
  picked: boolean; // while Timo counts
  shake?: unknown; // it shakes once for each new value
  named?: unknown; // for each new value it pops once, when Timo says its name
  onTap: () => void;
  style: StyleProp<ViewStyle>;
  children: ReactNode;
};

/** Something the child can choose: a group, or "Isto". With reduced motion it stands still. */
export function Choice(props: Props) {
  const { label, place, glows, picked, shake, named, onTap, style, children } = props;
  const still = useReducedMotion();
  const aside = useSharedValue(0);
  const scale = useSharedValue(1);
  const move = useAnimatedStyle(() => ({
    transform: [{ translateX: aside.get() }, { scale: scale.get() }],
  }));

  useEffect(() => {
    if (!shake || still) return;
    const to = (x: number) => withTiming(x, { duration: 80 });
    aside.set(withSequence(to(-14), to(14), to(-10), to(10), to(0)));
  }, [shake, still, aside]);

  useEffect(() => {
    if (!named || still) return;
    const to = (size: number) => withTiming(size, { duration: 300 });
    scale.set(withDelay(NAMED_AFTER_MS, withSequence(to(1.2), to(1))));
    return () => scale.set(1);
  }, [named, still, scale]);

  return (
    <Animated.View style={[styles.place, place, move]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onTap}
        style={[styles.choice, style, picked && styles.picked, glows && styles.glowing]}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute' },
  choice: { borderColor: '#FFFFFF', backgroundColor: '#FFFFFF' },
  picked: { borderColor: '#12304A' },
  glowing: { outlineWidth: 12, outlineColor: '#FFC533', outlineStyle: 'solid' },
});
