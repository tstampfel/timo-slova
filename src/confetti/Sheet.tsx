import { Group, Path } from '@shopify/react-native-skia';

import { COLORS, type Piece, SHAPES } from './pieces';

// Every shape in every colour, once. The confetti copies its pieces from an image of this.

const BOX = 48; // each shape is drawn around the middle of a box of this size
export const SHARP = 2; // image pixels per unit, so the pieces stay sharp on the tablet

/** The space of one shape in the image. */
export const CELL = BOX * SHARP;
export const SHEET = { width: COLORS.length * CELL, height: SHAPES.length * CELL };

export const cellOf = ({ shape, color }: Piece) => ({
  x: color * CELL,
  y: SHAPES.indexOf(shape) * CELL,
  width: CELL,
  height: CELL,
});

/** Straight lines through points on circles around the middle. */
function ring(count: number, at: (i: number) => { angle: number; r: number }): string {
  const points = Array.from({ length: count }, (_, i) => {
    const { angle, r } = at(i);
    return `${(Math.cos(angle) * r).toFixed(2)} ${(Math.sin(angle) * r).toFixed(2)}`;
  });
  return `M${points.join(' L')} Z`;
}
const hole = (r: number) => `M${-r} 0 A${r} ${r} 0 1 0 ${r} 0 A${r} ${r} 0 1 0 ${-r} 0 Z`;

const TEETH = 8;
const PATHS: Record<(typeof SHAPES)[number], string> = {
  // Two points out and two points in for every tooth.
  cog:
    ring(4 * TEETH, (i) => ({ angle: (i * Math.PI) / (2 * TEETH), r: i % 4 < 2 ? 21 : 15 })) +
    hole(6),
  nut: ring(6, (i) => ({ angle: (i * Math.PI) / 3, r: 20 })) + hole(9),
  star: ring(10, (i) => ({ angle: ((i - 2.5) * Math.PI) / 5, r: i % 2 ? 10 : 22 })),
  strip: 'M-6 -20 H6 V20 H-6 Z',
};

export function Sheet() {
  return SHAPES.map((shape, row) =>
    COLORS.map((color, column) => (
      <Group
        key={shape + color}
        transform={[
          { translateX: (column + 0.5) * CELL },
          { translateY: (row + 0.5) * CELL },
          { scale: SHARP },
        ]}
      >
        <Path path={PATHS[shape]} color={color} fillType="evenOdd" />
      </Group>
    )),
  );
}
