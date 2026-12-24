// The guides as Skia drawings, in the pixels of the 808x648 card in docs/design/Main.dc.html.
import { Circle, DashPathEffect, Group, Path, type SkFont, Text } from '@shopify/react-native-skia';
import { type SharedValue, useDerivedValue } from 'react-native-reanimated';

import type { Stroke } from '../types';
import { arrowOn, type Guides, startOf } from './guides';

export const CARD = { width: 808, height: 648 };
const SQUARE = { left: 184, top: 104, side: 440 }; // holds units 0-100
const UNIT = SQUARE.side / 100;

const LINE_COLOR = '#8CB9D6';
const MIDDLE_LINE_COLOR = '#C3DCEA';
const LETTER_COLOR = '#D9ECF5';
const ARROW_COLOR = '#5B93B5';
const DOT_COLOR = '#FFC533';
const NUMBER_COLOR = '#12304A';
const DEMO_COLOR = '#F0563F';

const INK_WIDTH = 30;
const WIDE_WIDTH = 64;
const ARROW_EDGE = 5; // on each side

const x = (units: number) => SQUARE.left + units * UNIT;
const y = (units: number) => SQUARE.top + units * UNIT;

const inUnits = [{ translateX: SQUARE.left }, { translateY: SQUARE.top }, { scale: UNIT }];
const line = { style: 'stroke', strokeCap: 'round', strokeJoin: 'round' } as const;

export function WritingLines() {
  return (
    <>
      <Path path="M48 104H760M48 544H760" style="stroke" strokeWidth={4} color={LINE_COLOR} />
      <Path path="M48 324H760" {...line} strokeWidth={3} color={MIDDLE_LINE_COLOR}>
        <DashPathEffect intervals={[4, 16]} />
      </Path>
    </>
  );
}

type LetterProps = { strokes: Stroke[]; look: NonNullable<Guides['letter']> };

export function Letter({ strokes, look }: LetterProps) {
  const wide = look === 'wide';
  const strokeWidth = (wide ? WIDE_WIDTH : INK_WIDTH) / UNIT;
  return (
    <Group transform={inUnits} opacity={wide ? 1 : 0.6}>
      {strokes.map(({ path }, i) => (
        <Path key={i} path={path} {...line} strokeWidth={strokeWidth} color={LETTER_COLOR} />
      ))}
    </Group>
  );
}

/** The light edge shows only where the arrow lies on accepted ink. */
export function Arrow({ stroke }: { stroke: Stroke }) {
  const at = arrowOn(stroke.path);
  if (!at) return null;
  const looks = [
    { color: LETTER_COLOR, edge: ARROW_EDGE },
    { color: ARROW_COLOR, edge: 0 },
  ];
  return looks.map(({ color, edge }) => (
    <Group key={color}>
      <Group transform={inUnits}>
        <Path path={stroke.path} {...line} strokeWidth={(5 + 2 * edge) / UNIT} color={color}>
          <DashPathEffect intervals={[2 / UNIT, 18 / UNIT]} />
        </Path>
      </Group>
      <Group transform={[{ translateX: x(at.x) }, { translateY: y(at.y) }, { rotate: at.angle }]}>
        <Path path="M-16 -16L4 0L-16 16" {...line} strokeWidth={8 + 2 * edge} color={color} />
      </Group>
    </Group>
  ));
}

/** font: Baloo 2 at size 32, or null while it loads. */
export function StartDot({
  stroke,
  number,
  font,
}: {
  stroke: Stroke;
  number: number;
  font: SkFont | null;
}) {
  const start = startOf(stroke.path);
  const text = String(number);
  return (
    <>
      <Circle cx={x(start.x)} cy={y(start.y)} r={27} color={DOT_COLOR} />
      {font && (
        <Text
          x={x(start.x) - font.getTextWidth(text) / 2}
          y={y(start.y) + 11}
          text={text}
          font={font}
          color={NUMBER_COLOR}
        />
      )}
    </>
  );
}

type DemoProps = {
  strokes: Stroke[];
  progress: SharedValue<number>; // 1.5 is halfway through the second stroke
  still: boolean; // show each stroke at once instead of moving along it
};

export function Demo({ strokes, progress, still }: DemoProps) {
  return (
    <Group transform={inUnits}>
      {strokes.map((stroke, i) => (
        <DemoStroke key={i} stroke={stroke} index={i} progress={progress} still={still} />
      ))}
    </Group>
  );
}

type DemoStrokeProps = Omit<DemoProps, 'strokes'> & { stroke: Stroke; index: number };

function DemoStroke({ stroke, index, progress, still }: DemoStrokeProps) {
  const end = useDerivedValue(() => {
    const drawn = Math.min(Math.max(progress.get() - index, 0), 1);
    return still ? Math.ceil(drawn) : drawn;
  });
  const opacity = useDerivedValue(() => (end.get() > 0 ? 1 : 0));
  return (
    <Path
      path={stroke.path}
      {...line}
      strokeWidth={INK_WIDTH / UNIT}
      color={DEMO_COLOR}
      end={end}
      opacity={opacity}
    />
  );
}
