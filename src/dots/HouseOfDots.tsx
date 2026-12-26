import { Circle, DashPathEffect, Group, Path } from '@shopify/react-native-skia';

import { pickDots } from '../engine/dots';
import { StillCanvas } from '../ui/StillCanvas';
import { outline, PICTURES } from './pictures';

const dots = pickDots(PICTURES[0].points, 10);
const reached = 5;
const colorOf = (i: number) => (i < reached ? '#1F8A6D' : i === reached ? '#FFC533' : '#7CC4E8');
const line = { style: 'stroke', strokeCap: 'round', strokeJoin: 'round' } as const;
const drawn = dots.slice(0, reached).map(({ x, y }) => `${x} ${y}`);

/** The picture on the card of "Spoji točke": the house, half drawn. */
export const HouseOfDots = () => (
  <StillCanvas style={{ width: 170, height: 176 }} pointerEvents="none">
    <Group transform={[{ scale: 0.37 }, { translateX: -470 }, { translateY: -177 }]}>
      <Path path={outline(dots)} {...line} strokeWidth={9} color="#8FA3B0">
        <DashPathEffect intervals={[4, 24]} />
      </Path>
      <Path path={`M${drawn.join(' L')}`} {...line} strokeWidth={18} color="#1F8A6D" />
      {dots.map(({ x, y }, i) => (
        <Circle key={i} cx={x} cy={y} r={i === reached ? 30 : 24} color={colorOf(i)} />
      ))}
    </Group>
  </StillCanvas>
);
