import { Canvas, Group, Path } from '@shopify/react-native-skia';
import { type ReactNode, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  type SharedValue,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { Drawn } from '../reward/RewardDrawings';
import type { Point } from '../types';
import { StillCanvas } from '../ui/StillCanvas';
import { useClock } from '../ui/useClock';
import {
  BUS,
  DOOR,
  DRIVE_MS,
  FIGURE,
  FIGURE_SCALE,
  IN_DOOR,
  ROAD,
  seatAt,
  SIGN,
  STOP_DISTANCE,
  WALK_MS,
  WHEELS,
  WINDOWS,
} from './layout';

// Colours from docs/design/Autobus.dc.html. `way` is how far the bus has driven: 0 at the first stop,
// 1 at the second.

const DARK = '#34495A';
const GLOW = '#F4813D';
const edge = { stroke: DARK, width: 5 };

const circle = (x: number, y: number, r: number) =>
  `M${x - r} ${y} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0 Z`;
const box = (left: number, top: number, width: number, height: number) =>
  `M${left} ${top} h${width} v${height} h${-width} Z`;

/** Drives from place to place. A new game comes from the left again; with reduced motion it jumps. */
export function useWay(goal: number): SharedValue<number> {
  const way = useSharedValue(-1);
  useEffect(() => {
    if (goal === 0) way.set(-1);
    way.set(withTiming(goal, { duration: DRIVE_MS }));
  }, [way, goal]);
  return way;
}

const DASH = { length: 70, period: 140 };
const DASHES = Array.from({ length: 16 }, (_, i) => `M${(i - 1) * DASH.period} 0h${DASH.length}`);

/** The road and the grass. Larger than the screen. */
export function Road({ way }: { way: SharedValue<number> }) {
  const driving = useDerivedValue(() => [
    { translateX: -((way.get() * STOP_DISTANCE) % DASH.period) },
    { translateY: ROAD.top + ROAD.height - 16 },
  ]);
  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Path path={box(0, ROAD.top, 1600, ROAD.height)} color="#8FA6B5" />
      <Path path={box(0, ROAD.top + ROAD.height, 1600, 1000)} color="#7CC7A6" />
      <Group transform={driving}>
        <Drawn path={DASHES.join('')} stroke="#FFFFFF" width={8} />
      </Group>
    </Canvas>
  );
}

/** A part of the world that the bus drives to and past. `at` is where it is on the way. */
export function Place({
  way,
  at,
  children,
}: {
  way: SharedValue<number>;
  at: number;
  children: ReactNode;
}) {
  const passing = useAnimatedStyle(() => ({
    transform: [{ translateX: (at - way.get()) * STOP_DISTANCE }],
  }));
  return (
    <Animated.View style={[styles.place, passing]} pointerEvents="none">
      {children}
    </Animated.View>
  );
}

const signTop = { x: SIGN.x - 44, y: SIGN.top };
/** The sign of a stop. */
export const Sign = () => (
  <StillCanvas style={styles.fill}>
    <Drawn path={`M${SIGN.x} ${SIGN.top}V${SIGN.bottom}`} stroke={DARK} width={8} />
    <Drawn path={box(signTop.x, signTop.y, 56, 56)} fill="#2E8FC0" {...edge} />
    <Drawn path={box(signTop.x + 12, signTop.y + 14, 32, 22)} fill="#FFFFFF" />
    <Drawn
      path={circle(signTop.x + 19, signTop.y + 40, 4) + circle(signTop.x + 37, signTop.y + 40, 4)}
      fill="#FFFFFF"
    />
  </StillCanvas>
);

/** Behind the bus at the end: the beach below the road, the sea and the sun. */
export const Sea = () => (
  <StillCanvas style={styles.fill}>
    <SeaDrawing />
  </StillCanvas>
);

const wave = (y: number) => `M0 ${y}${' q40 -18 80 0 t80 0'.repeat(10)}`;

export const SeaDrawing = () => (
  <>
    <Drawn path={circle(1150, 190, 52)} fill="#FFC533" />
    <Drawn
      path={box(0, ROAD.top + ROAD.height, STOP_DISTANCE, 1000)}
      fill="#F6DFA6" // the sand
    />
    <Drawn path={`${wave(540)} V1200 H0 Z`} fill="#2E8FC0" />
    {[600, 670].map((y) => (
      <Drawn key={y} path={wave(y)} stroke="#7FE3D0" width={7} />
    ))}
    <Drawn path="M1090 520 L1110 420" stroke="#8A5A12" width={9} />
    <Drawn path="M1030 424 Q1050 350 1122 356 Q1190 366 1194 440 Z" fill="#F0563F" {...edge} />
  </>
);

type BusProps = {
  way: SharedValue<number>;
  passengers: number;
  glowing: number; // how many glow, from the first one
  waving: boolean;
};

/** The bus with the ones that sit in it. */
export function Bus({ way, passengers, glowing, waving }: BusProps) {
  const { ms } = useClock(waving);
  const turning = useDerivedValue(() => [{ rotate: (way.get() * STOP_DISTANCE) / WHEELS.r }]);
  return (
    <Canvas style={styles.bus} pointerEvents="none">
      <Group transform={[{ translateX: -AROUND_BUS.left }, { translateY: -AROUND_BUS.top }]}>
        <BusDrawing passengers={passengers} glowing={glowing} waving={waving ? ms : undefined} />
        {WHEELS.xs.map((x) => (
          <Group key={x} transform={[{ translateX: x }, { translateY: WHEELS.y }]}>
            <Group transform={turning}>
              <Spokes />
            </Group>
          </Group>
        ))}
      </Group>
    </Canvas>
  );
}

/** With all lines of the bus. */
export const AROUND_BUS = {
  left: BUS.left - 6,
  top: BUS.top - 6,
  width: BUS.width + 12,
  height: WHEELS.y + WHEELS.r - BUS.top + 12,
};

const spoke = WHEELS.r * 0.36;
export const Spokes = () => (
  <Drawn path={`M${-spoke} 0H${spoke}M0 ${-spoke}V${spoke}`} stroke={DARK} width={4} />
);

const right = BUS.left + BUS.width;
const bottom = BUS.top + BUS.height;
const BODY =
  `M${BUS.left} ${BUS.top + 36} q0 -36 36 -36 H${right - 66} q46 0 54 44 L${right} 236 ` +
  `V${bottom} H${BUS.left} Z`;

type BusDrawingProps = {
  passengers: number;
  glowing?: number;
  waving?: SharedValue<number>; // milliseconds
};

export const BusDrawing = ({ passengers, glowing = 0, waving }: BusDrawingProps) => (
  <>
    <Drawn path={BODY} fill="#FFC533" {...edge} />
    {WINDOWS.tops.map((top) => (
      <Drawn
        key={top}
        path={box(WINDOWS.left, top, WINDOWS.width, WINDOWS.height)}
        fill="#BFE4F2"
        {...edge}
      />
    ))}
    <Drawn
      path={`M${BUS.left + 4} ${bottom - 12}H${DOOR.left - 6}`}
      stroke="#E5533D"
      width={10}
      cap="butt"
    />
    <Drawn path={`M944 128 h28 l12 82 h-40 Z`} fill="#BFE4F2" {...edge} />
    <Drawn path={box(DOOR.left, DOOR.top, DOOR.width, DOOR.height)} fill="#5C7485" {...edge} />
    {WHEELS.xs.map((x) => (
      <Group key={x}>
        <Drawn path={circle(x, WHEELS.y, WHEELS.r)} fill={DARK} />
        <Drawn path={circle(x, WHEELS.y, WHEELS.r * 0.5)} fill="#C3D0D8" />
      </Group>
    ))}
    {Array.from({ length: passengers }, (_, seat) => {
      const { x, y } = seatAt(seat);
      return (
        <Group
          key={seat}
          transform={[{ translateX: x }, { translateY: y }, { scale: FIGURE_SCALE }]}
        >
          <Figure passenger={seat} glows={seat < glowing} waving={waving} />
        </Group>
      );
    })}
  </>
);

/** Each passenger keeps its own colour. */
const COLORS = ['#E5533D', '#2E8FC0', '#1F8A6D', '#FFC533', '#7F5AA8'].concat(
  ['#F7A8B8', '#7FE3D0', '#A8D65A', '#C98A4B', '#FFFFFF'], // the lower row
);
const HEAD = circle(0, 0, 30);
const LEFT_ARM = 'M-28 8L-41 22';
const RIGHT_ARM = 'M28 8L41 22';
const RAISED_ARM = 'M31 8L34 -31';
const SHOULDER = { x: 31, y: 8 };

type FigureProps = { passenger: number; glows?: boolean; waving?: SharedValue<number> };

/** A small round robot, around 0, 0 in the box FIGURE. */
export const Figure = ({ passenger, glows, waving }: FigureProps) => (
  <>
    {glows && <Path path={HEAD} color={GLOW} style="stroke" strokeWidth={20} strokeJoin="round" />}
    <Drawn path="M-12 28V40H-20M12 28V40H20" stroke={DARK} width={7} />
    <Drawn path={LEFT_ARM} stroke={DARK} width={7} />
    {!waving && <Drawn path={RIGHT_ARM} stroke={DARK} width={7} />}
    <Drawn path="M0 -30V-41" stroke={DARK} width={4} />
    <Drawn path={circle(0, -42, 4)} fill="#FFC533" stroke={DARK} width={3} />
    <Drawn path={HEAD} fill={COLORS[passenger]} stroke={DARK} width={4} />
    <Drawn path={circle(0, 0, 21)} fill="#FFFFFF" />
    <Drawn path={circle(-9, -4, 4) + circle(9, -4, 4)} fill="#12304A" />
    <Drawn path="M-9 7q9 8 18 0" stroke="#12304A" width={4} />
    {waving && <WavingArm ms={waving} />}
  </>
);

/** In front of the head, which would hide it. Apart, so that the others have no shared value: see StillCanvas. */
function WavingArm({ ms }: { ms: SharedValue<number> }) {
  const transform = useDerivedValue(() => [{ rotate: 0.2 * Math.sin(ms.get() / 130) }]);
  return (
    <Group origin={SHOULDER} transform={transform}>
      <Drawn path={RAISED_ARM} stroke={DARK} width={7} />
    </Group>
  );
}

type PassengerProps = {
  passenger: number;
  from: Point;
  to: Point;
  walks: boolean; // from `from` through the door to `to`, and it stays there
};

/** One that is not in its seat: it stands at the stop, or gets in or out. */
export function Passenger({ passenger, from, to, walks }: PassengerProps) {
  const x = useSharedValue(from.x);
  const y = useSharedValue(from.y);
  useEffect(() => {
    if (!walks) return;
    const half = { duration: WALK_MS / 2 };
    x.set(withSequence(withTiming(IN_DOOR.x, half), withTiming(to.x, half)));
    y.set(withSequence(withTiming(IN_DOOR.y, half), withTiming(to.y, half)));
  }, [x, y, to.x, to.y, walks]);
  const walking = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { translateY: y.get() }],
  }));
  return (
    <Animated.View style={[styles.passenger, walking]}>
      <StillCanvas style={styles.figure}>
        <Group
          transform={[
            { scale: FIGURE_SCALE },
            { translateX: -FIGURE.left },
            { translateY: -FIGURE.top },
          ]}
        >
          <Figure passenger={passenger} />
        </Group>
      </StillCanvas>
    </Animated.View>
  );
}

/** The picture on the card of the game. */
export const BusPicture = () => (
  <View pointerEvents="none">
    <StillCanvas style={styles.picture}>
      <Group
        transform={[
          { scale: PICTURE_SCALE },
          { translateX: -AROUND_BUS.left },
          { translateY: -AROUND_BUS.top },
        ]}
      >
        <BusDrawing passengers={3} />
      </Group>
    </StillCanvas>
  </View>
);
const PICTURE_SCALE = 0.5;

const styles = StyleSheet.create({
  place: { position: 'absolute', left: 0, top: 0, bottom: 0, width: STOP_DISTANCE },
  fill: { flex: 1 },
  bus: { position: 'absolute', ...AROUND_BUS },
  passenger: {
    position: 'absolute',
    left: FIGURE.left * FIGURE_SCALE,
    top: FIGURE.top * FIGURE_SCALE,
  },
  figure: {
    width: (FIGURE.right - FIGURE.left) * FIGURE_SCALE,
    height: (FIGURE.bottom - FIGURE.top) * FIGURE_SCALE,
  },
  picture: { width: AROUND_BUS.width * PICTURE_SCALE, height: AROUND_BUS.height * PICTURE_SCALE },
});
