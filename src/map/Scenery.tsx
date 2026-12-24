import { Canvas, Circle, Group, Path, RoundedRect } from '@shopify/react-native-skia';
import { StyleSheet } from 'react-native';

/** The land behind the letters. Only the first world has something of its own: the rocket. */
export function Scenery({ rocket }: { rocket: boolean }) {
  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Circle cx={1120} cy={170} r={66} color="#FFE08A" />
      <Path path="M0 420 Q200 300 440 390 T900 350 T1280 400 V800 H0 Z" color="#9BD6BC" />
      <Path path="M0 520 Q300 420 640 500 T1280 470 V800 H0 Z" color="#7CC7A6" />
      <Path
        path="M150 600 C300 640 360 460 480 470 S600 590 700 540 S860 420 980 520 S1100 520 1140 440"
        color="#F6E7B8"
        style="stroke"
        strokeWidth={54}
        strokeCap="round"
      />
      {rocket && <Rocket />}
      <MagicWordStar />
    </Canvas>
  );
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

/** Where the path leads: the magic word. It is only a picture until #14. */
function MagicWordStar() {
  return (
    <Group transform={[{ translateX: 1084 }, { translateY: 356 }]}>
      <RoundedRect x={0} y={0} width={120} height={120} r={36} color="#12304A" />
      <Group transform={[{ translate: [24, 24] }, { scale: 3 }]}>
        <Path
          path="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z"
          color="#FFC533"
        />
      </Group>
    </Group>
  );
}
