import type { Shape } from '../reward/pictures';
import type { Point } from '../types';
import type { PartName } from './parts';

// From docs/design/Radionica.dc.html and RobotZiv.dc.html, around 0, 0 in the robot.

/** The box of a whole robot with hanging arms, with its lines. A raised arm reaches further right. */
export const ROBOT = { x: -130, y: -208, width: 264, height: 372 };

const DARK = '#34495A';
const METAL = '#8FA6B5';
const YELLOW = '#FFC533';
const edge = { stroke: DARK, width: 5 };

const circle = (x: number, y: number, r: number) =>
  `M${x - r} ${y} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0 Z`;
const box = (x: number, y: number, width: number, height: number, r: number) =>
  `M${x + r} ${y} h${width - 2 * r} a${r} ${r} 0 0 1 ${r} ${r} v${height - 2 * r} ` +
  `a${r} ${r} 0 0 1 ${-r} ${r} h${2 * r - width} a${r} ${r} 0 0 1 ${-r} ${-r} ` +
  `v${2 * r - height} a${r} ${r} 0 0 1 ${r} ${-r} Z`;

const FEET = 'M-60 136H-12V158H-60ZM12 136H60V158H12Z';
const BODY = box(-62, -20, 124, 112, 16);
const HEAD = box(-74, -142, 148, 114, 24);
const BALL = circle(0, -190, 14);

/** The simple parts. The others are made of two of these: see `piecesOf`. */
export type Piece = 'legs' | 'leftArm' | 'rightArm' | 'body' | 'antenna' | 'head';
/** From the back to the front. */
export const PIECES: Piece[] = ['legs', 'leftArm', 'rightArm', 'body', 'antenna', 'head'];
/** The right arm, on the right side of the screen, turns around this point. */
export const SHOULDER = { x: 62, y: 8 };

export function piecesOf(part: PartName): Piece[] {
  if (part === 'arms') return ['leftArm', 'rightArm'];
  if (part === 'bodyWithLegs') return ['legs', 'body'];
  if (part === 'headWithAntenna') return ['antenna', 'head'];
  return [part];
}

/** A piece in place. The eyes are closed until the robot is awake. */
export function shapesOf(piece: Piece, color: string, awake = false): Shape[] {
  switch (piece) {
    case 'legs':
      return [
        { path: 'M-30 90V138M30 90V138', stroke: DARK, width: 20, cap: 'butt' },
        { path: FEET, fill: METAL, ...edge },
      ];
    case 'leftArm':
      return [
        { path: 'M-62 8L-104 62', stroke: DARK, width: 17 },
        { path: circle(-108, 68, 15), fill: METAL, ...edge },
      ];
    case 'rightArm':
      return [
        { path: 'M62 8L108 62', stroke: DARK, width: 17 },
        { path: circle(112, 68, 15), fill: METAL, ...edge },
      ];
    case 'body':
      return [
        { path: BODY, fill: color, ...edge },
        { path: circle(0, 36, 27), fill: YELLOW, ...edge },
        { path: circle(0, 36, 8), fill: DARK },
      ];
    case 'antenna':
      return [
        { path: 'M0 -142V-176', ...edge },
        { path: BALL, fill: YELLOW, ...edge },
      ];
    case 'head':
      return [
        { path: HEAD, fill: '#C3D0D8', ...edge },
        { path: box(-56, -124, 112, 78, 18), fill: '#12304A' },
        ...(awake ? SMILE : CLOSED_EYES),
      ];
  }
}

const LIGHT = '#7FE3D0';
const SMILE: Shape[] = [
  { path: 'M-40 -84q14 -20 28 0M12 -84q14 -20 28 0', stroke: LIGHT, width: 8 },
  { path: 'M-20 -62q20 20 40 0', stroke: LIGHT, width: 7 },
];
const CLOSED_EYES: Shape[] = [{ path: 'M-40 -85h28M12 -85h28', stroke: LIGHT, width: 8 }];

const OUTLINES: Record<Piece, string> = {
  legs: `M-30 92V136M30 92V136 ${FEET}`,
  leftArm: `M-62 8L-104 62 ${circle(-108, 68, 15)}`,
  rightArm: `M62 8L108 62 ${circle(112, 68, 15)}`,
  body: BODY,
  antenna: `M0 -142V-176 ${BALL}`,
  head: HEAD,
};

/** The dashed place of a missing piece. */
export function placeOfPiece(piece: Piece): Shape {
  return { path: OUTLINES[piece], stroke: '#B7A777', width: 4, dash: [9, 10] };
}

/** The boxes of the parts in the robot, with their lines. */
export const PART_BOXES: Record<PartName, { x: number; y: number; width: number; height: number }> =
  {
    legs: { x: -63, y: 88, width: 126, height: 73 },
    body: { x: -65, y: -23, width: 130, height: 118 },
    arms: { x: -126, y: -1, width: 256, height: 87 },
    head: { x: -77, y: -145, width: 154, height: 120 },
    antenna: { x: -17, y: -207, width: 34, height: 68 },
    bodyWithLegs: { x: -65, y: -23, width: 130, height: 184 },
    headWithAntenna: { x: -77, y: -207, width: 154, height: 182 },
  };

/** Where the rope holds each part. */
export const HOOKS: Record<PartName, Point[]> = {
  legs: [
    { x: -30, y: 90 },
    { x: 30, y: 90 },
  ],
  body: [{ x: 0, y: -22 }],
  arms: [
    { x: -62, y: 4 },
    { x: 62, y: 4 },
  ],
  head: [{ x: 0, y: -144 }],
  antenna: [{ x: 0, y: -206 }],
  bodyWithLegs: [{ x: 0, y: -22 }],
  headWithAntenna: [{ x: 0, y: -206 }],
};

/** The body colour of each world, by its name. */
export const BODY_COLORS: Record<string, string> = {
  Raketa: '#E5533D',
  Garaža: '#2E8FC0',
  Šuma: '#1F8A6D',
  Farma: '#FFC533',
  'Zmajevo brdo': '#7F5AA8',
  'Selo kapa': '#F7A8B8',
  Blizanci: '#7FE3D0',
};
