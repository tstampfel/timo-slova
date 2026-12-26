import { Group } from '@shopify/react-native-skia';
import { StyleSheet, Text, View } from 'react-native';

import type { Shape } from '../reward/pictures';
import { Drawn } from '../reward/RewardDrawings';
import { StillCanvas } from '../ui/StillCanvas';
import { PLATE, WAGON } from './layout';

// Shapes and colours from docs/design/VlakDo20.dc.html. Places from layout.ts.

const OUTLINE = '#34495A';
const YELLOW = '#FFC533';

const outlined = (path: string, fill: string): Shape => ({
  path,
  fill,
  stroke: OUTLINE,
  width: 5,
});
const circle = (x: number, y: number, r: number) =>
  `M${x - r} ${y}a${r} ${r} 0 0 1 ${2 * r} 0a${r} ${r} 0 0 1 ${-2 * r} 0Z`;
const box = (x: number, y: number, width: number, height: number, r: number) =>
  `M${x + r} ${y}h${width - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${height - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - width}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - height}a${r} ${r} 0 0 1 ${r} ${-r}Z`;

const plate = box(PLATE.left, PLATE.top, PLATE.width, PLATE.height, 14);

export function wagon(isGap: boolean, isLit: boolean): Shape[] {
  return [
    { path: 'M130 80h24', stroke: OUTLINE, width: 9 },
    outlined(box(0, 0, WAGON.width, WAGON.height, 18), isGap ? YELLOW : '#E5533D'),
    { path: circle(34, 122, 20) + circle(98, 122, 20), fill: OUTLINE },
    { path: plate, fill: isLit ? YELLOW : '#FFFFFF' },
  ];
}

const GREEN = '#1F8A6D';
export const engine: Shape[] = [
  { path: 'M-12 140h12', stroke: OUTLINE, width: 9 },
  { path: 'M170 70L162 16H206L200 70Z', fill: OUTLINE },
  outlined('M0 0H96V170H0Z', GREEN),
  outlined('M96 70H226Q250 74 250 120V170H96Z', GREEN),
  outlined('M20 22H76V66H20Z', '#BFE4F2'),
  { path: circle(46, 180, 24) + circle(130, 180, 24) + circle(206, 180, 24), fill: OUTLINE },
];
export const steam: Shape = {
  path: circle(176, -8, 16) + circle(146, -36, 22) + circle(102, -58, 28),
  fill: '#FFFFFF',
};

export const Shapes = ({ shapes }: { shapes: Shape[] }) =>
  shapes.map((shape) => <Drawn key={shape.path} {...shape} />);

type AtProps = { left: number; top: number; children: React.ReactNode };
export const At = ({ left, top, children }: AtProps) => (
  <Group transform={[{ translateX: left }, { translateY: top }]}>{children}</Group>
);

const SMALL = 0.55;

/** "Vlak do 20" on the page "Igre". */
export const TrainPicture = () => (
  <View style={styles.picture}>
    <StillCanvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Group transform={[{ scale: SMALL }]}>
        <At left={4} top={64}>
          <Shapes shapes={wagon(false, false)} />
        </At>
        <At left={158} top={64}>
          <Shapes shapes={wagon(true, false)} />
        </At>
        <At left={312} top={4}>
          <Shapes shapes={engine} />
        </At>
      </Group>
    </StillCanvas>
    {['19', '?'].map((number, i) => (
      <Text key={number} style={[styles.smallNumber, { left: (4 + 154 * i) * SMALL }]}>
        {number}
      </Text>
    ))}
  </View>
);

const styles = StyleSheet.create({
  picture: { width: 312, height: 118 },
  smallNumber: {
    position: 'absolute',
    top: (64 + PLATE.top) * SMALL,
    width: WAGON.width * SMALL,
    fontFamily: 'Baloo2_700Bold',
    fontSize: 30,
    lineHeight: (PLATE.height + 4) * SMALL,
    textAlign: 'center',
    color: '#12304A',
  },
});
