import { Group } from '@shopify/react-native-skia';
import { StyleSheet, Text, View } from 'react-native';

import type { Shape } from '../reward/pictures';
import { Drawn } from '../reward/RewardDrawings';
import { StillCanvas } from '../ui/StillCanvas';
import { FLOOR, LEAF } from './layout';

// Shapes and colours from docs/design/CarobnaVrata.dc.html, on its 1280 x 800 screen.

const OUTLINE = '#34495A';
const DARK = '#12304A';
const PURPLE = '#7F5AA8';
const YELLOW = '#FFC533';
const MIDDLE = 1050;

/** An arch around the middle of the door, down to `bottom`. */
const arch = (left: number, top: number, bottom: number) => {
  const right = 2 * MIDDLE - left;
  const side = top + MIDDLE - left; // where the round part begins
  const bend = `${left} ${top} ${MIDDLE} ${top}`;
  return `M${left} ${bottom}V${side}Q${bend}Q${right} ${top} ${right} ${side}V${bottom}Z`;
};
const circle = (x: number, y: number, r: number) =>
  `M${x - r} ${y}a${r} ${r} 0 0 1 ${2 * r} 0a${r} ${r} 0 0 1 ${-2 * r} 0Z`;
const star = (x: number, y: number) => `M${x} ${y}l7 16 18 2-13 12 4 18-16-9-16 9 4-18-13-12 18-2Z`;

const frame = (bottom: number): Shape => ({ path: arch(880, 130, bottom), fill: OUTLINE });
const STARS: Shape = { path: star(866, 196) + star(1240, 166), fill: YELLOW };

/** The frame of the door, and the dark behind it with some stars. */
export const DOORWAY: Shape[] = [
  frame(FLOOR),
  STARS,
  { path: arch(LEAF.left, LEAF.top, FLOOR), fill: DARK },
  { path: star(980, 250) + star(1120, 330) + star(990, 450) + star(1100, 540), fill: YELLOW },
];

/** The left leaf. The right one is its mirror image. */
export const LEAF_SHAPES: Shape[] = [
  {
    path: `M${LEAF.left} ${FLOOR}V300Q${LEAF.left} ${LEAF.top} ${MIDDLE} ${LEAF.top}V${FLOOR}Z`,
    fill: PURPLE,
  },
  { path: `M${MIDDLE} ${LEAF.top}V${FLOOR}M${LEAF.left} 420H${MIDDLE}`, stroke: OUTLINE, width: 6 },
  { path: circle(1022, 480, 13), fill: YELLOW },
];

export const Shapes = ({ shapes }: { shapes: Shape[] }) =>
  shapes.map((shape) => <Drawn key={shape.path} {...shape} />);

const PICTURE = { width: 300, height: 172, scale: 0.62, left: 808, top: 126 };
const BOTTOM = 420; // the picture shows only the upper part of the door
const CODE = [
  { sign: 'A', color: '#1F8A6D', ink: '#FFFFFF' },
  { sign: '?', color: YELLOW, ink: DARK },
  { sign: '', color: '#EAF3EC', ink: DARK },
];

/** "Čarobna vrata" on the page "Igre". */
export const DoorPicture = () => (
  <View style={PICTURE_SIZE}>
    <StillCanvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <DoorDrawing />
    </StillCanvas>
    <View style={styles.code}>
      {CODE.map(({ sign, color, ink }) => (
        <View key={sign} style={[styles.place, { backgroundColor: color }]}>
          <Text style={[styles.sign, { color: ink }]}>{sign}</Text>
        </View>
      ))}
    </View>
  </View>
);

export const PICTURE_SIZE = { width: PICTURE.width, height: PICTURE.height };

export const DoorDrawing = () => (
  <Group
    transform={[
      { scale: PICTURE.scale },
      { translateX: -PICTURE.left },
      { translateY: -PICTURE.top },
    ]}
  >
    <Shapes
      shapes={[
        frame(BOTTOM),
        STARS,
        { path: arch(LEAF.left, LEAF.top, BOTTOM), fill: PURPLE },
        { path: `M${MIDDLE} ${LEAF.top}V${BOTTOM}`, stroke: OUTLINE, width: 6, cap: 'butt' },
        { path: circle(1022, 376, 13) + circle(1078, 376, 13), fill: YELLOW },
      ]}
    />
  </Group>
);

const styles = StyleSheet.create({
  code: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 78,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  place: {
    width: 48,
    height: 52,
    borderWidth: 4,
    borderColor: OUTLINE,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sign: { fontFamily: 'Baloo2_700Bold', fontSize: 34, lineHeight: 46 },
});
