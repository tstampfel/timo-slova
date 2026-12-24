import {
  Circle,
  DashPathEffect,
  Group,
  Path,
  RoundedRect,
  Text,
  type SkFont,
} from '@shopify/react-native-skia';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';

import { CHEST_COG_BOTTOM, CHEST_COG_TOP, EAR_COG, type Pose } from './poses';

const OUTLINE = '#34495A';
const NAVY = '#12304A';
const TIN = '#C3D0D8';
const TIN_SHADE = '#9FB1BC';
const STEEL = '#8499A6';
const BRASS = '#E0A22E';
const RED = '#E5533D';
const GLOW = '#7FE3D0';

const CLAW = 'M10 -9 A13.5 13.5 0 1 0 10 9';
const LETTER_CENTRE = 102;
const LETTER_BASELINE = 232;
const LETTER_MAX_WIDTH = 46;

const RIVETS = [
  { x: 52, y: 82, r: 4 },
  { x: 52, y: 150, r: 4 },
  { x: 120, y: 82, r: 4 },
  { x: 188, y: 150, r: 4 },
  { x: 68, y: 253, r: 3.5 },
  { x: 68, y: 186, r: 3.5 },
  { x: 172, y: 253, r: 3.5 },
  { x: 172, y: 186, r: 3.5 },
];

const EYES = [88, 152];

type RobotProps = {
  pose: SharedValue<Pose>;
  /** How far the pupils are from the middle of the eyes: x and y. */
  gaze: SharedValue<number[]>;
  letter: string;
  /** Baloo 2, or null while it loads: the panel is then empty. */
  font: SkFont | null;
  /** How far the chest cogs have turned, in degrees. */
  turn: SharedValue<number>;
  blinking: SharedValue<boolean>;
};

/** Timo's drawing, to be placed inside a Skia canvas. */
export function Robot({ pose, gaze, letter, font, turn, blinking }: RobotProps) {
  const leftArm = useDerivedValue(() => curve(pose.get().leftArm));
  const rightArm = useDerivedValue(() => curve(pose.get().rightArm));
  const leftClaw = useDerivedValue(() => placed(pose.get().leftClaw));
  const rightClaw = useDerivedValue(() => placed(pose.get().rightClaw));
  const lamp = useDerivedValue(() => {
    const [red, green, blue] = pose.get().lamp.map(Math.round);
    return `rgb(${red}, ${green}, ${blue})`;
  });
  const mouth = useDerivedValue(() => {
    const { mouth: lips } = pose.get();
    return `${curve(lips)} Q${lips[6]} ${lips[7]} ${lips[0]} ${lips[1]} Z`;
  });
  const look = useDerivedValue(() => {
    const [x, y] = gaze.get();
    return [{ translateX: x }, { translateY: y }];
  });
  const lid = useDerivedValue(() => {
    const [ends, bend] = pose.get().lid;
    return `M-11 ${ends} Q0 ${bend} 11 ${ends}`;
  });
  const shutOpacity = useDerivedValue(() => (blinking.get() ? 1 : pose.get().eyesShut[0]));
  const openOpacity = useDerivedValue(() => 1 - shutOpacity.get());

  return (
    <Group strokeJoin="round">
      {/* Shadow on the ground */}
      <Path path="M44 291 A76 8 0 1 0 196 291 A76 8 0 1 0 44 291 Z" color={NAVY} opacity={0.18} />

      <Arm path={leftArm} />
      <Arm path={rightArm} />
      <Claw transform={leftClaw} />
      <Claw transform={rightClaw} />

      {/* Legs and feet */}
      <Plate x={82} y={256} width={22} height={20} color={STEEL} />
      <Plate x={136} y={256} width={22} height={20} color={STEEL} />
      <Outlined path="M66 290 V286 Q66 270 92 270 Q112 270 112 286 V290 Z" color={RED} />
      <Outlined path="M174 290 V286 Q174 270 148 270 Q128 270 128 286 V290 Z" color={RED} />

      <Cog path={EAR_COG} x={36} y={108} turn={turn} ratio={0.5} color={BRASS}>
        <Disc cx={0} cy={0} r={8} color="#8A5A12" outlineWidth={3} />
      </Cog>
      <Cog path={EAR_COG} x={204} y={108} turn={turn} ratio={-0.5} color={BRASS}>
        <Disc cx={0} cy={0} r={8} color="#8A5A12" outlineWidth={3} />
      </Cog>

      {/* Spring antenna and lamp */}
      <Line path="M120 52 L112 46 L128 41 L112 36 L128 31 L120 26" color={OUTLINE} width={4} />
      <Disc cx={120} cy={16} r={12} color={lamp} outlineWidth={4} />

      {/* Neck, body and head */}
      <Plate x={100} y={158} width={40} height={24} color={STEEL} />
      <Path path="M100 170 H140" style="stroke" strokeWidth={3} color={OUTLINE} />
      <Plate x={56} y={176} width={128} height={86} r={14} color={TIN} />
      <Plate x={38} y={50} width={164} height={114} r={20} color={TIN} />
      <Line path="M52 66 H188" color="#F1F6F8" width={7} />
      <Line path="M192 82 V146" color={TIN_SHADE} width={8} />
      <Line path="M175 192 V248" color={TIN_SHADE} width={6} />
      {RIVETS.map(({ x, y, r }) => (
        <Circle key={`${x}-${y}`} cx={x} cy={y} r={r} color="#6F8594" />
      ))}

      {EYES.map((x) => (
        <Group key={x} transform={[{ translateX: x }]}>
          <Disc cx={0} cy={104} r={26} color={BRASS} outlineWidth={4} />
          <Disc cx={0} cy={104} r={18.5} color="#FFFFFF" outlineWidth={3} />
          <Group opacity={openOpacity} transform={look}>
            <Circle cx={0} cy={104} r={9.5} color={NAVY} />
            <Circle cx={3} cy={100} r={3.2} color="#FFFFFF" />
          </Group>
          <Group opacity={shutOpacity}>
            <Disc cx={0} cy={104} r={18.5} color="#DDE6EB" outlineWidth={3} />
            <Line path={lid} color={OUTLINE} width={6} />
          </Group>
        </Group>
      ))}

      <RoundedRect x={82} y={134} width={76} height={24} r={8} color={NAVY} />
      <Path path={mouth} color={RED} />
      <Line path={mouth} color={GLOW} width={4.5} />

      {/* Chest: letter panel and cog window */}
      <Plate x={74} y={190} width={56} height={58} r={8} color={NAVY} outline={BRASS} />
      {font && <PanelLetter letter={letter} font={font} />}
      <RoundedRect x={136} y={190} width={34} height={58} r={8} color={OUTLINE} />
      <Cog
        path={CHEST_COG_TOP}
        x={153}
        y={206}
        turn={turn}
        ratio={1}
        color="#F2BE4E"
        outlineWidth={1.5}
      >
        <Circle r={4.75} color={OUTLINE} />
      </Cog>
      <Cog
        path={CHEST_COG_BOTTOM}
        x={153}
        y={231}
        turn={turn}
        ratio={-1.25}
        offset={22.5}
        color={RED}
        outlineWidth={1.5}
      >
        <Circle r={4.25} color={OUTLINE} />
      </Cog>
    </Group>
  );
}

function PanelLetter({ letter, font }: { letter: string; font: SkFont }) {
  const width = font.getTextWidth(letter);
  // LJ, NJ and DŽ are one letter in Croatian but too wide for the panel at full size.
  const scale = Math.min(1, LETTER_MAX_WIDTH / width);
  return (
    <Group transform={[{ translateX: LETTER_CENTRE }, { translateY: LETTER_BASELINE }, { scale }]}>
      <Text x={-width / 2} y={0} text={letter} font={font} color={GLOW} />
    </Group>
  );
}

function Arm({ path }: { path: SharedValue<string> }) {
  return (
    <>
      <Path path={path} style="stroke" strokeWidth={21} color={OUTLINE} />
      <Path path={path} style="stroke" strokeWidth={16} color={TIN}>
        <DashPathEffect intervals={[6, 3.5]} />
      </Path>
    </>
  );
}

function Claw({ transform }: { transform: SharedValue<ReturnType<typeof placed>> }) {
  return (
    <Group transform={transform}>
      <Line path={CLAW} color={OUTLINE} width={13} />
      <Line path={CLAW} color={RED} width={7} />
    </Group>
  );
}

type CogProps = {
  path: string;
  x: number;
  y: number;
  turn: SharedValue<number>;
  /** Speed and direction compared with the top chest cog. */
  ratio: number;
  offset?: number;
  color: string;
  outlineWidth?: number;
  children: React.ReactNode;
};

function Cog({ path, x, y, turn, ratio, offset = 0, color, outlineWidth, children }: CogProps) {
  const transform = useDerivedValue(() => placed([x, y, offset + turn.get() * ratio]));
  return (
    <Group transform={transform}>
      <Outlined path={path} color={color} outlineWidth={outlineWidth} />
      {children}
    </Group>
  );
}

// Fill and outline are always two shapes. With a nested <Paint> the outline is drawn before the
// fill on Android but after it in the tests, so the fill would cover half of it on the tablet.

type OutlinedProps = { path: string; color: string; outlineWidth?: number };

function Outlined({ path, color, outlineWidth = 4 }: OutlinedProps) {
  return (
    <>
      <Path path={path} color={color} />
      <Path
        path={path}
        style="stroke"
        strokeJoin="round"
        strokeWidth={outlineWidth}
        color={OUTLINE}
      />
    </>
  );
}

type DiscProps = {
  cx: number;
  cy: number;
  r: number;
  color: string | SharedValue<string>;
  outlineWidth: number;
};

function Disc({ color, outlineWidth, ...circle }: DiscProps) {
  return (
    <>
      <Circle {...circle} color={color} />
      <Circle {...circle} style="stroke" strokeWidth={outlineWidth} color={OUTLINE} />
    </>
  );
}

type PlateProps = {
  x: number;
  y: number;
  width: number;
  height: number;
  r?: number;
  color: string;
  outline?: string;
};

function Plate({ color, outline = OUTLINE, r = 0, ...rect }: PlateProps) {
  return (
    <>
      <RoundedRect {...rect} r={r} color={color} />
      <RoundedRect
        {...rect}
        r={r}
        style="stroke"
        strokeJoin="round"
        strokeWidth={4}
        color={outline}
      />
    </>
  );
}

type LineProps = { path: string | SharedValue<string>; color: string; width: number };

function Line({ path, color, width }: LineProps) {
  return <Path path={path} style="stroke" strokeCap="round" strokeWidth={width} color={color} />;
}

/** SVG path of one curve: start, bend and end. */
function curve([x1, y1, bendX, bendY, x2, y2]: number[]): string {
  'worklet';
  return `M${x1} ${y1} Q${bendX} ${bendY} ${x2} ${y2}`;
}

function placed([x, y, degrees]: number[]) {
  'worklet';
  return [{ translateX: x }, { translateY: y }, { rotate: (degrees * Math.PI) / 180 }];
}
