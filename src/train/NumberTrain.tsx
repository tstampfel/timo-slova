import { useEffect } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { MovingDigit } from '../count/MovingDigit';
import { MOVE_MS } from '../count/useRound';
import type { Train } from '../engine/numberTrain';
import { Drawn } from '../reward/RewardDrawings';
import type { Glyph, Point } from '../types';
import { StillCanvas } from '../ui/StillCanvas';
import { ENGINE, onCard, onPlate, PLATE, RAIL, TRAIN, WAGON, wagonLeft } from './layout';
import type { Play } from './play';
import { At, engine, Shapes, steam, wagon } from './TrainDrawings';

export const Rails = () => (
  <StillCanvas style={StyleSheet.absoluteFill} pointerEvents="none">
    <Drawn path={`M0 ${RAIL}H4000`} stroke="#8A5A12" width={12} />
  </StillCanvas>
);

/** How long the train takes to come, and to drive out of sight. */
export const ROLL_MS = { comes: 1200, leaves: 2400 };
const AWAY = 1300; // from its place, to either side

type Props = {
  train: Train;
  stage: Play['stage'];
  lit: number[]; // the numbers on yellow plates
  written?: { glyph: Glyph; before: Point[][]; lines: Point[][] }; // on its way to the gap, and there
  onTap?: () => void;
};

/**
 * A train with its numbers, over the whole screen. It comes from the left and drives off to the right;
 * with reduced motion it is there, or away, at once. Mount it anew for each train.
 */
export function NumberTrain({ train: { row, missing }, stage, lit, written, onTap }: Props) {
  const x = useSharedValue(-AWAY);
  useEffect(() => {
    if (stage === 'comes') {
      x.set(withTiming(0, { duration: ROLL_MS.comes, easing: Easing.out(Easing.quad) }));
    }
    if (stage === 'leaves') {
      x.set(withTiming(AWAY, { duration: ROLL_MS.leaves, easing: Easing.in(Easing.quad) }));
    }
  }, [stage, x]);
  const rolling = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  const gap = row.indexOf(missing);
  const places = written && onPlate(gap, written.glyph, written.before, written.lines);
  return (
    <Animated.View style={[StyleSheet.absoluteFill, rolling]} pointerEvents="box-none">
      <StillCanvas style={StyleSheet.absoluteFill} pointerEvents="none">
        {row.map((value, i) => (
          <At key={value} left={wagonLeft(i)} top={WAGON.top}>
            <Shapes shapes={wagon(value === missing && !written, lit.includes(value))} />
          </At>
        ))}
        <At {...ENGINE}>
          {stage === 'leaves' && <Drawn {...steam} />}
          <Shapes shapes={engine} />
        </At>
      </StillCanvas>
      {row.map((value, i) => (
        <Text key={value} style={[styles.number, { left: wagonLeft(i) + PLATE.left }]}>
          {value !== missing ? value : written ? '' : '?'}
        </Text>
      ))}
      <Pressable
        accessible={!!onTap}
        accessibilityRole={onTap && 'button'}
        accessibilityLabel={onTap && 'Vlak kreće'}
        disabled={!onTap}
        onPress={onTap}
        style={styles.train}
      />
      {written && places && (
        <>
          {written.before.length > 0 && (
            <MovingDigit lines={written.before} from={onCard()} to={places.before} ms={MOVE_MS} />
          )}
          <MovingDigit lines={written.lines} from={onCard()} to={places.last} ms={MOVE_MS} />
        </>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  number: {
    position: 'absolute',
    top: WAGON.top + PLATE.top,
    width: PLATE.width,
    fontFamily: 'Baloo2_700Bold',
    fontSize: 54,
    lineHeight: PLATE.height + 4, // the digits of this font are a little above the middle
    textAlign: 'center',
    color: '#12304A',
  },
  train: { position: 'absolute', ...TRAIN },
});
