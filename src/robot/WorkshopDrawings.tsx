import { DashPathEffect, Group, Path, Rect, RoundedRect } from '@shopify/react-native-skia';
import { useEffect } from 'react';
import {
  Easing,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import type { World } from '../map/lettersMap';
import { HOOKS, PART_BOXES } from './drawings';
import type { PartName } from './parts';
import { RobotFriend, RobotPart } from './RobotFriend';

// The workshop screen's Skia drawings, from docs/design/Radionica.dc.html.

const ROBOT_AT = { x: 660, y: 466 };
const SCALE = 1.12;
const HANGS_AT = { x: 1100, y: 320 }; // the middle of the part on the rope
export const FLY_MS = 600;
const DOWN_FROM = 460; // above its place, so out of the screen
const DOWN_MS = 400;

type WorkshopProps = {
  world: World;
  parts: PartName[]; // on the robot
  awake?: boolean;
  next?: PartName; // hangs on the rope
  flying: boolean; // the next part is on its way to the robot
  width: number; // of the screen
};

export function Workshop({ world, parts, awake, next, flying, width }: WorkshopProps) {
  return (
    <>
      <Rect x={0} y={640} width={width} height={160} color="#C98A4B" />
      <Path path={`M0 640H${width}`} style="stroke" strokeWidth={6} color="#34495A" />
      <RoundedRect x={380} y={120} width={560} height={530} r={40} color="#FFFFFF" />
      <Path path="M480 650H840" style="stroke" strokeWidth={16} strokeCap="round" color="#34495A" />
      <Group transform={[{ translateX: ROBOT_AT.x }, { translateY: ROBOT_AT.y }, { scale: SCALE }]}>
        <RobotFriend world={world} parts={parts} awake={awake} />
      </Group>
      {next && !flying && <Arrow part={next} />}
      {next && <HangingPart key={next} world={world} part={next} flying={flying} />}
    </>
  );
}

/** Where 0, 0 of the robot is while this part hangs on the rope. */
function hangingAt(part: PartName) {
  const { x, y, width, height } = PART_BOXES[part];
  return {
    x: HANGS_AT.x - (x + width / 2) * SCALE,
    y: HANGS_AT.y - (y + height / 2) * SCALE,
  };
}

/** The rope from above the screen to the part. */
function Rope({ part }: { part: PartName }) {
  const from = hangingAt(part);
  const hooks = HOOKS[part].map(({ x, y }) => ({ x: from.x + x * SCALE, y: from.y + y * SCALE }));
  const knot = hooks[0].y - 40;
  const rope =
    `M${HANGS_AT.x} -100V${knot}` +
    hooks.map(({ x, y }) => `M${HANGS_AT.x} ${knot}L${x} ${y}`).join('');
  return <Path path={rope} style="stroke" strokeWidth={10} strokeCap="round" color="#8FA6B5" />;
}

/** The dashed arrow to the place of the part. */
function Arrow({ part }: { part: PartName }) {
  const { x, y, width, height } = PART_BOXES[part];
  const start = { x: HANGS_AT.x - (width / 2) * SCALE - 20, y: HANGS_AT.y - 20 };
  const end = {
    x: ROBOT_AT.x + (x + width) * SCALE + 24,
    y: ROBOT_AT.y + (y + height / 2) * SCALE,
  };
  const bend = { x: (start.x + end.x) / 2, y: Math.min(start.y, end.y) - 60 };
  const angle = Math.atan2(end.y - bend.y, end.x - bend.x);
  const wing = (turn: number) =>
    `${end.x - 30 * Math.cos(angle + turn)} ${end.y - 30 * Math.sin(angle + turn)}`;
  const red = { style: 'stroke', strokeWidth: 10, strokeCap: 'round', color: '#F0563F' } as const;
  return (
    <>
      <Path path={`M${start.x} ${start.y}Q${bend.x} ${bend.y} ${end.x} ${end.y}`} {...red}>
        <DashPathEffect intervals={[4, 24]} />
      </Path>
      <Path path={`M${wing(0.6)}L${end.x} ${end.y}L${wing(-0.6)}`} {...red} strokeJoin="round" />
    </>
  );
}

type HangingPartProps = { world: World; part: PartName; flying: boolean };

/** Comes down on the rope and hangs there, or flies to its place. It goes a little too far and back: it clicks in. */
function HangingPart({ world, part, flying }: HangingPartProps) {
  const still = useReducedMotion();
  const above = useSharedValue(still ? 0 : -DOWN_FROM);
  useEffect(() => {
    above.set(withTiming(0, { duration: DOWN_MS }));
  }, [above]);
  const down = useDerivedValue(() => [{ translateY: above.get() }]);

  const way = useSharedValue(0); // 1 at its place
  useEffect(() => {
    if (!flying) return;
    way.set(still ? 1 : withTiming(1, { duration: FLY_MS, easing: Easing.out(Easing.back(1.2)) }));
  }, [flying, still, way]);

  const from = hangingAt(part);
  const transform = useDerivedValue(() => [
    { translateX: from.x + (ROBOT_AT.x - from.x) * way.get() },
    { translateY: from.y + (ROBOT_AT.y - from.y) * way.get() },
    { scale: SCALE },
  ]);
  return (
    <Group transform={down}>
      {!flying && <Rope part={part} />}
      <Group transform={transform}>
        <RobotPart world={world} part={part} />
      </Group>
    </Group>
  );
}
