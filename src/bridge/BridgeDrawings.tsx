import { Canvas, DashPathEffect, Group, Path } from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { useSharedValue, withTiming } from 'react-native-reanimated';

import { writingSquare } from '../canvas/ink';
import type { World } from '../map/lettersMap';
import { partsOf } from '../robot/parts';
import { RobotFriend } from '../robot/RobotFriend';
import { type Place, placeStroke } from '../strokes/free';
import type { Glyph } from '../types';
import { StillCanvas } from '../ui/StillCanvas';
import { CARD, FRIEND, HIGH_FIVE, PLANK, plankLeft } from './layout';

const line = { style: 'stroke', strokeCap: 'round', strokeJoin: 'round' } as const;

/** The two banks, the water and the empty places of the planks. Larger than the screen. */
export function River({ planks }: { planks: number }) {
  return (
    <>
      <Path path="M0 480H330V1000H0Z" color="#7CC7A6" />
      <Path path="M940 480H1600V1000H940Z" color="#7CC7A6" />
      <Path path="M330 650Q400 630 470 650T610 650T750 650T940 650V1000H330Z" color="#2E8FC0" />
      {Array.from({ length: planks }, (_, plank) => (
        <Path key={plank} path={plankPath(plank)} style="stroke" strokeWidth={5} color="#FFFFFF">
          <DashPathEffect intervals={[12, 10]} />
        </Path>
      ))}
    </>
  );
}

/** The outline of a plank in its place. */
export function plankPath(plank: number): string {
  const [w, h, r] = [PLANK.width - 5, PLANK.height - 5, 8]; // inside, with its line
  return (
    `M${plankLeft(plank) + 2.5 + r} ${PLANK.top + 2.5} h${w - 2 * r} a${r} ${r} 0 0 1 ${r} ${r} ` +
    `v${h - 2 * r} a${r} ${r} 0 0 1 ${-r} ${r} h${2 * r - w} a${r} ${r} 0 0 1 ${-r} ${-r} ` +
    `v${2 * r - h} a${r} ${r} 0 0 1 ${r} ${-r} Z`
  );
}

/** Turned around, so that the arm it can raise is on Timo's side. */
export const FRIEND_PLACE = [
  { translateX: FRIEND.x },
  { translateY: FRIEND.y },
  { scaleX: -FRIEND.scale },
  { scaleY: FRIEND.scale },
];

/** The robot friend on the other side. It raises its arm for the high-five. */
export function Friend({ world, armUp }: { world: World; armUp: boolean }) {
  const arm = useSharedValue(0);
  useEffect(() => {
    arm.set(withTiming(armUp ? HIGH_FIVE : 0, { duration: 400 }));
  }, [arm, armUp]);
  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Group transform={FRIEND_PLACE}>
        <RobotFriend world={world} parts={partsOf(world)} awake arm={arm} />
      </Group>
    </Canvas>
  );
}

type BigGlyphProps = {
  glyph: Glyph;
  place: Place; // where the child writes it
  light: boolean; // behind lines that are already written
};

/** The whole letter or number on the writing card, below the ink. */
export function BigGlyph({ glyph, place, light }: BigGlyphProps) {
  const { left, top, side } = writingSquare(CARD);
  return (
    <StillCanvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Group
        transform={[{ translateX: left }, { translateY: top }, { scale: side / 100 }]}
        opacity={light ? 0.3 : 1}
      >
        {glyph.strokes.map((stroke, i) => (
          <Path
            key={i}
            path={placeStroke(stroke, place).path}
            {...line}
            strokeWidth={7}
            color="#1F8A6D"
          />
        ))}
      </Group>
    </StillCanvas>
  );
}
