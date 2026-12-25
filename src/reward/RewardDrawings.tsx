// The reward screen's Skia drawings. `ms` is the time since the ink came to its place or the child
// tapped the picture. Before 0 the ink is on its way.
import { Circle, DashPathEffect, Group, Path, type SkSize } from '@shopify/react-native-skia';
import { type SharedValue, useDerivedValue } from 'react-native-reanimated';

import { bringHome, wayHome } from '../strokes/home';
import type { Point, Stroke } from '../types';
import type { Move } from './moves';
import { LETTER_WIDTH, type Part, type Picture, PICTURE, type Place, type Shape } from './pictures';

const LETTER_COLOR = '#1F8A6D'; // like accepted ink on the writing card

/** How long the ink moves from where it was written to its place in the picture. */
export const HOME_MS = 400;

/** The child sees the letter alone first, then the picture grows around it. */
const GROW_AFTER_MS = 400;
const GROW_MS = 500;

/**
 * How far the canvas goes past the space for the picture: to every edge of the 1280 x 800 screen or a
 * little further, because ink that was written far to the side starts there.
 */
export const SPILL = { left: 480, right: 88, top: 88, bottom: 208 };

/** Puts the box of PICTURE in the middle of its space on a canvas of this size. */
export function pictureFit({ width, height }: SkSize) {
  'worklet';
  const [across, down] = [width - SPILL.left - SPILL.right, height - SPILL.top - SPILL.bottom];
  const scale = Math.max(Math.min(across / PICTURE.width, down / PICTURE.height), 0);
  return [
    { translateX: SPILL.left + (across - PICTURE.width * scale) / 2 },
    { translateY: SPILL.top + (down - PICTURE.height * scale) / 2 },
    { scale },
  ];
}

type Clock = { ms: SharedValue<number>; still: boolean };

const round = { style: 'stroke', strokeCap: 'round', strokeJoin: 'round' } as const;

type PictureProps = Clock & { picture: Picture; strokes: Stroke[]; ink: Point[][] };

/** In the box of PICTURE. `ink` is what the child wrote for these strokes, in writing box units. */
export function RewardPicture({ picture, strokes, ink, ms, still }: PictureProps) {
  const { letter, behind, inFront = [] } = picture;
  const size = useDerivedValue(() => {
    const t = Math.min(Math.max((ms.get() - GROW_AFTER_MS) / GROW_MS, 0), 1);
    return still ? 1 : 1 - (1 - t) ** 3;
  });
  const grown = useDerivedValue(() => [{ scale: size.get() }]);
  const origin = { x: PICTURE.width / 2, y: PICTURE.height / 2 };
  const written = ink.length > 0 && (
    <Written letter={letter} strokes={strokes} ink={ink} ms={ms} size={size} />
  );
  return (
    <>
      <Group transform={grown} origin={origin}>
        <Parts parts={behind} ms={ms} />
      </Group>
      {letter.move ? (
        <Moving move={letter.move} ms={ms}>
          {written}
        </Moving>
      ) : (
        written
      )}
      <Group transform={grown} origin={origin}>
        <Parts parts={inFront} ms={ms} />
      </Group>
    </>
  );
}

type WrittenProps = Pick<PictureProps, 'strokes' | 'ink' | 'ms'> & {
  letter: Picture['letter'];
  size: SharedValue<number>; // of the picture around it, up to 1
};

/**
 * The ink at its place. Before 0 ms it is on the way there from where it was written. It moves as a
 * whole, and its line always looks as thick.
 */
function Written({ letter, strokes, ink, ms, size }: WrittenProps) {
  const path = bringHome(ink, strokes)
    .map((line, i) => inkPath(line, placeOf(letter, i)))
    .join(' ');
  // It widens as the picture grows, so at first the letter is alone.
  const edgeWidth = useDerivedValue(() => (letter.edge?.width ?? 0) * size.get());

  const { from, to, scale } = wayHome(ink, strokes);
  const middle = {
    x: letter.x + (to.x * letter.width) / 100,
    y: letter.y + (to.y * letter.height) / 100,
  };
  const aside = {
    x: ((from.x - to.x) * letter.width) / 100,
    y: ((from.y - to.y) * letter.height) / 100,
  };
  // 1 where it was written, 0 at its place.
  const away = useDerivedValue(() => Math.min(Math.max(-ms.get() / HOME_MS, 0), 1) ** 3);
  const inkSize = useDerivedValue(() => 1 + (1 / scale - 1) * away.get());
  const inkWidth = useDerivedValue(() => LETTER_WIDTH / inkSize.get());
  const transform = useDerivedValue(() => [
    { translateX: aside.x * away.get() },
    { translateY: aside.y * away.get() },
    { scale: inkSize.get() },
  ]);
  return (
    <Group transform={transform} origin={middle}>
      {letter.fill && <Path path={path} color={letter.fill} opacity={size} />}
      {letter.edge && (
        <Path path={path} {...round} strokeWidth={edgeWidth} color={letter.edge.color} />
      )}
      <Path path={path} {...round} strokeWidth={inkWidth} color={LETTER_COLOR} />
    </Group>
  );
}

/** Where a stroke of the letter goes. The ink has one line for every stroke, in the same order. */
export function placeOf(letter: Picture['letter'], stroke: number): Place {
  return letter.ownPlace?.[stroke] ?? letter;
}

/** Rounded like the ink on the writing card, but a real corner, such as in L, stays sharp. */
export function inkPath(line: Point[], { x, y, width, height }: Place): string {
  if (line.length === 0) return ''; // its stroke was written in one go with the one before
  const points = line.map((point) => ({
    x: x + (point.x * width) / 100,
    y: y + (point.y * height) / 100,
  }));
  const at = (point: Point) => `${point.x.toFixed(2)} ${point.y.toFixed(2)}`;
  const middle = (a: Point, b: Point) => at({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

  let path = `M${at(points[0])}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [before, point, after] = points.slice(i - 1, i + 2);
    path += isCorner(before, point, after)
      ? ` L${at(point)}`
      : ` L${middle(before, point)} Q${at(point)} ${middle(point, after)}`;
  }
  return `${path} L${at(points[points.length - 1])}`;
}

/** Turns by more than 45 degrees. */
function isCorner(before: Point, point: Point, after: Point): boolean {
  const [inX, inY] = [point.x - before.x, point.y - before.y];
  const [outX, outY] = [after.x - point.x, after.y - point.y];
  const turn = Math.atan2(inX * outY - inY * outX, inX * outX + inY * outY);
  return Math.abs(turn) > Math.PI / 4;
}

function Parts({ parts, ms }: { parts: Part[]; ms: SharedValue<number> }) {
  return parts.map((part, i) => {
    if ('move' in part) {
      return (
        <Moving key={i} move={part.move} ms={ms}>
          <Parts parts={part.parts} ms={ms} />
        </Moving>
      );
    }
    if ('place' in part) {
      const { x, y, scale } = part.place;
      return (
        <Group key={i} transform={[{ translateX: x }, { translateY: y }, { scale }]}>
          <Parts parts={part.parts} ms={ms} />
        </Group>
      );
    }
    return <Drawn key={i} {...part} />;
  });
}

type MovingProps = { move: Move; ms: SharedValue<number>; children: React.ReactNode };

function Moving({ move: { origin, at }, ms, children }: MovingProps) {
  const moved = useDerivedValue(() => at(Math.max(ms.get(), 0)));
  const transform = useDerivedValue(() => moved.get().transform);
  const opacity = useDerivedValue(() => moved.get().opacity ?? 1);
  return (
    <Group transform={transform} origin={origin} opacity={opacity}>
      {children}
    </Group>
  );
}

export function Drawn({ path, fill, stroke, width, cap = 'round', dash }: Shape) {
  return (
    <>
      {fill && <Path path={path} color={fill} />}
      {stroke && (
        <Path path={path} {...round} strokeCap={cap} strokeWidth={width} color={stroke}>
          {dash && <DashPathEffect intervals={dash} />}
        </Path>
      )}
    </>
  );
}

/** The ground and the confetti of docs/design/Nagrada.dc.html, on its 1280 x 800 screen. */
export function Backdrop() {
  return (
    <>
      <Path path="M0 640 Q320 560 700 630 T1280 610 V800 H0 Z" color="#F0A92B" />
      {CONFETTI.map(([x, y, r, color]) => (
        <Circle key={x} cx={x} cy={y} r={r} color={color} />
      ))}
    </>
  );
}

const CONFETTI: [number, number, number, string][] = [
  [520, 120, 10, '#FFFFFF'],
  [1180, 180, 14, '#FFFFFF'],
  [470, 330, 8, '#FFFFFF'],
  [1210, 430, 9, '#FFFFFF'],
  [1090, 90, 11, '#F0563F'],
  [560, 230, 12, '#F0563F'],
  [1150, 330, 8, '#F0563F'],
];

const SPARKS = 28;
const SPARK_MS = 1600;
const SPARK_COLORS = ['#FFFFFF', '#F0563F', '#2E8FC0', '#1F8A6D'];
const STAR = 'M0 -20 Q3 -3 20 0 Q3 3 0 20 Q-3 3 -20 0 Q-3 -3 0 -20 Z';

/** One burst from `from`, on the 1280 x 800 screen. Without motion the sparks just stay. */
export function Sparks({ from, ms, still }: Clock & { from: Point }) {
  return Array.from({ length: SPARKS }, (_, i) => (
    <Spark key={i} index={i} from={from} ms={ms} still={still} />
  ));
}

function Spark({ index, from, ms, still }: Clock & { from: Point; index: number }) {
  const angle = (index / SPARKS) * 2 * Math.PI;
  const reach = [380, 290, 340][index % 3];
  const size = [1.3, 0.8, 1][index % 3];
  // 0 at the start and 1 when it is gone.
  const age = useDerivedValue(() => (still ? 0.5 : Math.min(ms.get() / SPARK_MS, 1)));
  const transform = useDerivedValue(() => {
    const t = age.get();
    const out = reach * (1 - (1 - t) ** 3);
    return [
      { translateX: from.x + Math.cos(angle) * out },
      { translateY: from.y + Math.sin(angle) * out + 120 * t * t }, // they fall a little
      { rotate: t * 3 },
      { scale: size },
    ];
  });
  const opacity = useDerivedValue(() => Math.min(1, 2.5 * (1 - age.get())));
  return (
    <Path
      path={STAR}
      transform={transform}
      opacity={opacity}
      color={SPARK_COLORS[index % SPARK_COLORS.length]}
    />
  );
}
