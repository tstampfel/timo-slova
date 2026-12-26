import { Canvas, Circle, Group, Path } from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { useSharedValue, withTiming } from 'react-native-reanimated';

import { ROAD, ROAD_WIDTH, SUN } from './layout';

const FILL_MS = 500; // the step 'path' of useShow
const road = { path: ROAD, style: 'stroke', strokeCap: 'round' } as const;

type Props = {
  world: string; // the name of the shown world
  filled: number; // the part of the road that is yellow, from 0 to 1
};

/** The land behind the letters. Only the first world has something of its own: the rocket. */
export function Scenery({ world, filled }: Props) {
  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Circle cx={SUN.x} cy={SUN.y} r={SUN.radius} color="#FFE08A" />
      <Path path="M0 420 Q200 300 440 390 T900 350 T1280 400 V800 H0 Z" color="#9BD6BC" />
      <Path path="M0 520 Q300 420 640 500 T1280 470 V800 H0 Z" color="#7CC7A6" />
      <Path {...road} color="#F6E7B8" strokeWidth={ROAD_WIDTH} />
      {/* The key: another world shows its own length at once. */}
      {filled > 0 && <Filled key={world} part={filled} />}
      {world === 'Raketa' && <Rocket />}
    </Canvas>
  );
}

/** The road the child has already come. It grows when `part` does. */
function Filled({ part }: { part: number }) {
  const end = useSharedValue(part);
  useEffect(() => {
    end.set(withTiming(part, { duration: FILL_MS }));
  }, [part, end]);
  return <Path {...road} color="#FFC533" strokeWidth={22} start={0} end={end} />;
}

function Rocket() {
  return (
    <>
      <Group
        transform={[{ translateX: 168 }, { translateY: 410 }, { rotate: (-28 * Math.PI) / 180 }]}
      >
        <Path path="M-46 90 L-86 140 L-40 128 Z M46 90 L86 140 L40 128 Z" color="#F0563F" />
        <Path path="M0 -120 C58 -70 58 60 44 128 H-44 C-58 60 -58 -70 0 -120 Z" color="#FFFFFF" />
        <Path path="M0 -120 C30 -94 44 -60 49 -24 H-49 C-44 -60 -30 -94 0 -120 Z" color="#F0563F" />
        <Circle cx={0} cy={26} r={24} color="#12304A" />
        <Circle cx={0} cy={26} r={15} color="#7FE3D0" />
      </Group>
      <Path path="M60 560 Q170 500 290 560 Q300 596 170 598 Q50 596 60 560 Z" color="#5FAE8E" />
    </>
  );
}
