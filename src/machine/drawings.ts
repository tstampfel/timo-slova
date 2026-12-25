import { box, oval, type Shape } from '../reward/pictures';

// The owner's drawings for Timo's machine (issue #26), in the units of their SVG files.
// MachineDrawings.tsx puts them on the 1280 x 800 screen.

const LINE = '#34495A';
const GOLD = '#E0A22E';
const STEEL = '#9FB1BC';
const PLATE = '#C3D0D8';
const RED = '#E5533D';
const YELLOW = '#FFC533';
const NAVY = '#12304A';

const line = { stroke: LINE, width: 6 };
const thin = { stroke: LINE, width: 4 };

// ploca.svg

export const hose: Shape[] = [
  { path: 'M-70 330 Q-110 330 -110 372 V410', stroke: LINE, width: 34 },
  {
    path: 'M-70 330 Q-110 330 -110 372 V410 M-76 330 H20',
    stroke: GOLD,
    width: 22,
  },
];

/** Both are around 0, 0, so that they can turn. The big one has twelve teeth, the small one ten. */
export const bigGear: Shape = {
  path: 'M44.4 -7.5 L57.7 -5.5 L57.7 5.5 L44.4 7.5 L42.2 15.7 L52.7 24.1 L47.3 33.6 L34.7 28.7 L28.7 34.7 L33.6 47.3 L24.1 52.7 L15.7 42.2 L7.5 44.4 L5.5 57.7 L-5.5 57.7 L-7.5 44.4 L-15.7 42.2 L-24.1 52.7 L-33.6 47.3 L-28.7 34.7 L-34.7 28.7 L-47.3 33.6 L-52.7 24.1 L-42.2 15.7 L-44.4 7.5 L-57.7 5.5 L-57.7 -5.5 L-44.4 -7.5 L-42.2 -15.7 L-52.7 -24.1 L-47.3 -33.6 L-34.7 -28.7 L-28.7 -34.7 L-33.6 -47.3 L-24.1 -52.7 L-15.7 -42.2 L-7.5 -44.4 L-5.5 -57.7 L5.5 -57.7 L7.5 -44.4 L15.7 -42.2 L24.1 -52.7 L33.6 -47.3 L28.7 -34.7 L34.7 -28.7 L47.3 -33.6 L52.7 -24.1 L42.2 -15.7 Z',
  fill: GOLD,
  ...line,
};
export const smallGear: Shape = {
  path: 'M29.4 -6.0 L39.7 -4.5 L39.7 4.5 L29.4 6.0 L27.3 12.4 L34.8 19.7 L29.5 27.0 L20.3 22.1 L14.8 26.1 L16.6 36.4 L8.0 39.2 L3.4 29.8 L-3.4 29.8 L-8.0 39.2 L-16.6 36.4 L-14.8 26.1 L-20.3 22.1 L-29.5 27.0 L-34.8 19.7 L-27.3 12.4 L-29.4 6.0 L-39.7 4.5 L-39.7 -4.5 L-29.4 -6.0 L-27.3 -12.4 L-34.8 -19.7 L-29.5 -27.0 L-20.3 -22.1 L-14.8 -26.1 L-16.6 -36.4 L-8.0 -39.2 L-3.4 -29.8 L3.4 -29.8 L8.0 -39.2 L16.6 -36.4 L14.8 -26.1 L20.3 -22.1 L29.5 -27.0 L34.8 -19.7 L27.3 -12.4 Z',
  fill: STEEL,
  ...line,
};

export const PEGS_FILL = '#F6E7B8'; // behind the pegs

export const plate: Shape[] = [
  { path: box(560, -74, 58, 90, 8), fill: STEEL, ...line },
  { path: box(548, -88, 82, 24, 8), fill: RED, ...line },
  { path: box(0, 20, 760, 410, 44), fill: PLATE, ...line },
  { path: box(24, 44, 712, 272, 30), fill: PEGS_FILL, ...thin },
];

export const lamps = [
  { x: 70, y: 365, color: '#7FE3D0' },
  { x: 120, y: 365, color: YELLOW },
  { x: 170, y: 365, color: '#F7A8B8' },
  { x: 590, y: 365, color: '#F7A8B8' },
  { x: 640, y: 365, color: YELLOW },
  { x: 690, y: 365, color: '#7FE3D0' },
];

// raketa.svg

export const rocket: Shape[] = [
  {
    path: 'M46 268 L4 354 L10 402 L62 372 Z M194 268 L236 354 L230 402 L178 372 Z',
    fill: RED,
    ...line,
  },
  { path: 'M120 8 C196 76 218 210 192 392 H48 C22 210 44 76 120 8 Z', fill: '#EAF6FB', ...line },
  { path: 'M120 8 C156 40 180 80 193 124 H47 C60 80 84 40 120 8 Z', fill: RED, ...line },
  { path: box(44, 378, 152, 24, 10), fill: STEEL, ...line },
  { path: oval(120, 224, 64), fill: '#BFE4F2', stroke: GOLD, width: 11 },
];

/** One of Timo's ears, around 0, 0. */
export const ear: Shape = {
  path: 'M13.6 -3.5 L18.8 -2.7 L18.8 2.7 L13.6 3.5 L12.1 7.1 L15.2 11.4 L11.4 15.2 L7.1 12.1 L3.5 13.6 L2.7 18.8 L-2.7 18.8 L-3.5 13.6 L-7.1 12.1 L-11.4 15.2 L-15.2 11.4 L-12.1 7.1 L-13.6 3.5 L-18.8 2.7 L-18.8 -2.7 L-13.6 -3.5 L-12.1 -7.1 L-15.2 -11.4 L-11.4 -15.2 L-7.1 -12.1 L-3.5 -13.6 L-2.7 -18.8 L2.7 -18.8 L3.5 -13.6 L7.1 -12.1 L11.4 -15.2 L15.2 -11.4 L12.1 -7.1 Z',
  fill: GOLD,
  ...thin,
};

/** Timo in the window, without his ears. */
export const head: Shape[] = [
  { path: 'M0 -36 V-46', ...thin, cap: 'butt' },
  { path: oval(0, -52, 8), fill: YELLOW, ...thin },
  { path: box(-50, -36, 100, 76, 16), fill: PLATE, ...thin },
  { path: oval(-22, -2, 15) + oval(22, -2, 15), fill: '#FFFFFF', stroke: GOLD, width: 5 },
  { path: oval(-19, -1, 7) + oval(25, -1, 7), fill: NAVY },
  { path: 'M-18 22 Q0 38 18 22', stroke: NAVY, width: 6 },
];

// plamen.svg, with the same viewBox as the rocket

export const flame: Shape = {
  path: 'M88 396 Q84 452 120 492 Q156 452 152 396 Z',
  fill: YELLOW,
  stroke: RED,
  width: 7,
};

// postolje.svg

export const pad: Shape[] = [
  { path: box(10, 60, 300, 34, 12), fill: '#4B5D6B', ...line },
  { path: 'M50 60 L74 10 H246 L270 60 Z', fill: STEEL, ...line },
  {
    path: 'M84 40 h22 m16 0 h22 m16 0 h22 m16 0 h22',
    stroke: YELLOW,
    width: 10,
    cap: 'butt',
  },
];

// dim.svg

export const smoke: Shape = {
  path: oval(60, 60, 46) + oval(130, 40, 54) + oval(210, 44, 56) + oval(284, 62, 44),
  fill: '#FFFFFF',
};

// gumb.svg

export const button: Shape[] = [
  { path: box(250, 336, 260, 78, 39), fill: '#8E2F20' },
  { path: box(250, 326, 260, 78, 39), fill: RED, ...line },
  { path: 'M358 344 L410 365 L358 386 Z', fill: '#FFFFFF', stroke: '#FFFFFF', width: 8 },
];

// karta.svg has the rocket, the small gear and these

export const cardMachine: Shape[] = [
  { path: box(104, 76, 88, 96, 14), fill: PLATE, ...thin },
  { path: box(122, 142, 52, 18, 9), fill: RED, ...thin },
];
export const cardPad: Shape = { path: box(8, 168, 98, 14, 7), fill: '#4B5D6B', ...thin };
