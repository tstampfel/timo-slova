import { Canvas, Group, Path } from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, {
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { rock } from '../reward/moves';
import type { Part } from '../reward/pictures';
import { Drawn, RewardPicture } from '../reward/RewardDrawings';
import type { Point } from '../types';
import { Beating } from '../ui/Beating';
import { StillCanvas } from '../ui/StillCanvas';
import { useClock } from '../ui/useClock';
import { cheese, MOUSE, mouse, SCENE } from '../word/scenes';
import { CHEESE, MOUSE_SCALE, pieces } from './layout';

const GLOW = '#F4813D';

type TableProps = {
  count: number;
  taken: number; // the last ones, which the mouse has taken
  glowing: number; // how many glow, from the first one
  onTap?: () => void; // the table waits for the child, and beats
};

/** The cheese. A piece that the mouse has taken leaves a dashed place. */
export function Table({ count, taken, glowing, onTap }: TableProps) {
  const waiting = onTap !== undefined;
  return (
    <Beating on={waiting}>
      <Pressable
        accessible={waiting}
        accessibilityRole={waiting ? 'button' : undefined}
        accessibilityLabel={waiting ? 'Dodirni sir' : undefined}
        disabled={!waiting}
        onPress={onTap}
        style={styles.table}
      >
        <StillCanvas style={styles.fill} pointerEvents="none">
          <Pieces count={count} taken={taken} glowing={glowing} />
        </StillCanvas>
      </Pressable>
    </Beating>
  );
}

const [WEDGE] = cheese;

export function Pieces({ count, taken, glowing }: Omit<TableProps, 'onTap'>) {
  const { x: middleX, y: middleY } = CHEESE.middle;
  return pieces(count).map(({ x, y, scale }, i) => (
    <Group
      key={i}
      transform={[
        { translateX: x },
        { translateY: y },
        { scale },
        { translateX: -middleX },
        { translateY: -middleY },
      ]}
    >
      {i >= count - taken ? (
        <Drawn path={WEDGE.path} stroke="#8A5A12" width={3} dash={[7, 7]} />
      ) : (
        <>
          {i < glowing && (
            <Path
              path={WEDGE.path}
              color={GLOW}
              style="stroke"
              strokeWidth={17}
              strokeJoin="round"
            />
          )}
          {cheese.map((shape) => (
            <Drawn key={shape.path} {...shape} />
          ))}
        </>
      )}
    </Group>
  ));
}

const ARM = 'M282 158 Q268 190 226 184';
/** Only at the end: its arm goes over the belly, around the shoulder. */
const RUBS: Part = {
  move: rock(282, 158, 0.14, 160),
  parts: [
    { path: ARM, stroke: '#34495A', width: 28 },
    { path: ARM, stroke: MOUSE, width: 18 },
  ],
};
const HUNGRY = { letter: { x: 0, y: 0, ...SCENE }, behind: mouse };
const FULL = { ...HUNGRY, inFront: [RUBS] };

/** The mouse of the word MIŠ, in the box of its scene. */
export const MouseDrawing = ({ full, ms }: { full: boolean; ms: SharedValue<number> }) => (
  <RewardPicture picture={full ? FULL : HUNGRY} strokes={[]} ink={[]} ms={ms} still />
);

type MouseProps = {
  way: Point & { ms: number };
  full: boolean; // it rubs its belly
};

/** Goes to each new place of `way`; with reduced motion it is there at once. */
export function Mouse({ way, full }: MouseProps) {
  const { ms } = useClock();
  const x = useSharedValue(way.x);
  const y = useSharedValue(way.y);
  useEffect(() => {
    x.set(withTiming(way.x, { duration: way.ms }));
    y.set(withTiming(way.y, { duration: way.ms }));
  }, [x, y, way.x, way.y, way.ms]);
  const going = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { translateY: y.get() }],
  }));
  return (
    <Animated.View style={[styles.mouse, going]} pointerEvents="none">
      <Canvas style={styles.fill}>
        <Group transform={[{ scale: MOUSE_SCALE }]}>
          <MouseDrawing full={full} ms={ms} />
        </Group>
      </Canvas>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  table: { flex: 1, borderRadius: 32, backgroundColor: '#FFF1C4' },
  mouse: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: SCENE.width * MOUSE_SCALE,
    height: SCENE.height * MOUSE_SCALE,
  },
});
