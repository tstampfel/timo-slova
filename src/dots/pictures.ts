import type { DotPoint } from '../engine/dots';
import {
  blink,
  bounce,
  drift,
  flicker,
  hop,
  liftOff,
  type Move,
  puff,
  rock,
  twinkle,
} from '../reward/moves';
import type { Part } from '../reward/pictures';
import type { Point } from '../types';

// The pictures of "Spoji točke", on the 1280 x 800 screen of the design, all on its white paper.
// The first five have 5 to 10 dots, the other five 11 to 20. Each one looks like the thing with any
// of its numbers.

export type DotsPicture = {
  id: string; // also in Progress.lastDots; Timo names it with the voice line `dots-<id>`
  points: DotPoint[]; // in drawing order
  fill: string; // the colour inside the lines
  behind?: Part[];
  inFront: (dots: Point[]) => Part[];
  move: Move; // of all of it, also of the lines of the child
};

const DARK = '#12304A';
const OUTLINE = '#34495A';
const RED = '#E5533D';
const ORANGE = '#F59A3C';
const YELLOW = '#FFC533';
const BLUE = '#7CC4E8';
const BROWN = '#8F6637';

/** The straight lines through all the dots and back to the first one. */
export const outline = (dots: Point[]) => `M${dots.map(({ x, y }) => `${x} ${y}`).join(' L')} Z`;

const circle = (x: number, y: number, r: number) =>
  `M${x - r} ${y} a${r} ${r} 0 0 1 ${2 * r} 0 a${r} ${r} 0 0 1 ${-2 * r} 0 Z`;

/** With ten dots it is the house of docs/design/SpojiTocke.dc.html. The door has dots from 9 on. */
const house: DotsPicture = {
  id: 'house',
  points: [
    { x: 700, y: 210 },
    { x: 880, y: 350 },
    { x: 880, y: 430, from: 6, to: 8 },
    { x: 880, y: 430, from: 10 },
    { x: 880, y: 620 },
    { x: 700, y: 620, from: 8, to: 8 },
    { x: 760, y: 620, from: 9 },
    { x: 760, y: 500, from: 9 },
    { x: 640, y: 500, from: 9 },
    { x: 640, y: 620, from: 9 },
    { x: 520, y: 620 },
    { x: 520, y: 480, from: 7, to: 8 },
    { x: 520, y: 350 },
  ],
  fill: '#FFE3A8',
  behind: [
    { move: puff(815, 215, 0), parts: [{ path: circle(815, 215, 13), fill: '#C3D0D8' }] },
    { path: 'M790 235 H840 V340 H790 Z', fill: BROWN },
  ],
  inFront: () => [
    { path: 'M700 210 L880 350 H520 Z', fill: RED },
    { path: 'M640 500 H760 V620 H640 Z', fill: BROWN },
    { path: circle(740, 562, 7), fill: YELLOW },
    { path: 'M560 395 H630 V460 H560 Z', fill: BLUE, stroke: OUTLINE, width: 6 },
    { path: 'M770 395 H840 V460 H770 Z', fill: BLUE, stroke: OUTLINE, width: 6 },
  ],
  move: hop(16, 500),
};

/** With 5 and 6 dots its lines cross where the tail begins. */
const fish: DotsPicture = {
  id: 'fish',
  points: [
    { x: 480, y: 420 },
    { x: 650, y: 290, to: 8 },
    { x: 580, y: 310, from: 9 },
    { x: 710, y: 300, from: 9 },
    { x: 820, y: 380, from: 7 },
    { x: 930, y: 540, to: 6 },
    { x: 890, y: 420, from: 6, to: 6 },
    { x: 930, y: 300 },
    { x: 890, y: 420, from: 8 },
    { x: 930, y: 540, from: 7 },
    { x: 820, y: 460, from: 7 },
    { x: 650, y: 550, to: 9 },
    { x: 710, y: 540, from: 10 },
    { x: 580, y: 530, from: 10 },
  ],
  fill: ORANGE,
  inFront: () => [
    { path: circle(572, 392, 17), fill: '#FFFFFF' },
    { path: circle(568, 392, 9), fill: DARK },
    { path: 'M520 440 Q548 462 578 446', stroke: DARK, width: 6 },
    { path: 'M640 390 Q672 420 640 452 M694 390 Q726 420 694 452', stroke: YELLOW, width: 9 },
  ],
  move: drift,
};

/** In one line, as children draw it. With ten dots the line goes around it. */
const star: DotsPicture = {
  id: 'star',
  points: [
    { x: 710, y: 205 },
    { x: 776, y: 408, from: 6, to: 9 },
    { x: 842, y: 612, to: 9 },
    { x: 669, y: 486, from: 7, to: 9 },
    { x: 496, y: 360, to: 9 },
    { x: 710, y: 360, from: 8, to: 9 },
    { x: 924, y: 360, to: 9 },
    { x: 751, y: 486, from: 9, to: 9 },
    { x: 578, y: 612, to: 9 },
    { x: 769, y: 349, from: 10 },
    { x: 924, y: 360, from: 10 },
    { x: 805, y: 461, from: 10 },
    { x: 842, y: 612, from: 10 },
    { x: 710, y: 530, from: 10 },
    { x: 578, y: 612, from: 10 },
    { x: 615, y: 461, from: 10 },
    { x: 496, y: 360, from: 10 },
    { x: 651, y: 349, from: 10 },
  ],
  fill: YELLOW,
  inFront: () => [
    { path: `${circle(684, 415, 9)} ${circle(736, 415, 9)}`, fill: DARK },
    { path: 'M680 448 Q710 476 740 448', stroke: DARK, width: 7 },
  ],
  move: rock(710, 430, 0.12, 400),
};

const DECK = 500;

const boat: DotsPicture = {
  id: 'boat',
  points: [
    { x: 630, y: 180 },
    { x: 735, y: 300, from: 10 },
    { x: 840, y: 420, from: 8 },
    { x: 760, y: DECK, from: 8 },
    { x: 940, y: DECK },
    { x: 850, y: 640, from: 6 },
    { x: 705, y: 640, to: 5 },
    { x: 705, y: 640, from: 7, to: 7 },
    { x: 705, y: 640, from: 9 },
    { x: 560, y: 640, from: 6 },
    { x: 470, y: DECK },
    { x: 630, y: DECK },
  ],
  fill: '#FFF1D0',
  behind: [{ path: 'M630 180 L570 205 L630 230 Z', fill: YELLOW }],
  inFront: (dots) => [
    { path: outline(dots.filter(({ y }) => y >= DECK)), fill: RED },
    { path: `${circle(640, 550, 14)} ${circle(705, 550, 14)} ${circle(770, 550, 14)}`, fill: BLUE },
  ],
  move: rock(705, 640, 0.06, 600),
};

const rocket: DotsPicture = {
  id: 'rocket',
  points: [
    { x: 710, y: 170 },
    { x: 790, y: 310, from: 9 },
    { x: 790, y: 470, from: 7 },
    { x: 880, y: 640 },
    { x: 785, y: 580 },
    { x: 710, y: 580, from: 6, to: 6 },
    { x: 710, y: 580, from: 8, to: 8 },
    { x: 710, y: 580, from: 10 },
    { x: 635, y: 580 },
    { x: 540, y: 640 },
    { x: 630, y: 470, from: 7 },
    { x: 630, y: 310, from: 9 },
  ],
  fill: RED,
  behind: [
    {
      move: flicker(710, 580),
      parts: [
        { path: 'M660 580 Q670 640 710 690 Q750 640 760 580 Z', fill: YELLOW },
        { path: 'M685 580 Q690 620 710 650 Q730 620 735 580 Z', fill: ORANGE },
      ],
    },
  ],
  inFront: () => [{ path: circle(710, 385, 34), fill: BLUE, stroke: '#FFFFFF', width: 9 }],
  move: liftOff,
};

// The pictures with 11 to 20 dots. Any two dots are more than 2 x TOUCH apart, so no point touches
// both. Each is the same on both sides: the points on the right, from top to bottom, are mirrored.

const MIDDLE = 710;
const mirrored = (right: DotPoint[]) =>
  right.map((point) => ({ ...point, x: 2 * MIDDLE - point.x })).reverse();

/** A point that is only in the pictures with these numbers of dots. */
const only = (x: number, y: number, counts: number[]): DotPoint[] =>
  counts.map((count) => ({ x, y, from: count, to: count }));
const ODD = [11, 13, 15, 17, 19];
const EVEN = [12, 14, 16, 18, 20];

const wing: DotPoint[] = [
  ...only(751, 300, ODD),
  { x: 790, y: 222, from: 20 },
  { x: 870, y: 168, from: 12 },
  { x: 950, y: 190 },
  { x: 952, y: 285, from: 18 },
  { x: 915, y: 370 },
  { x: 835, y: 425 },
  { x: 915, y: 490, from: 16 },
  { x: 900, y: 585 },
  { x: 815, y: 640, from: 14 },
];
const butterfly: DotsPicture = {
  id: 'butterfly',
  points: [...only(MIDDLE, 310, EVEN), ...wing, { x: MIDDLE, y: 560 }, ...mirrored(wing)],
  fill: BLUE,
  inFront: () => [
    { path: `${circle(895, 272, 26)} ${circle(525, 272, 26)}`, fill: YELLOW },
    { path: `${circle(845, 535, 20)} ${circle(575, 535, 20)}`, fill: ORANGE },
    { path: 'M704 270 Q690 205 650 190 M716 270 Q730 205 770 190', stroke: DARK, width: 7 },
    { path: 'M710 300 V570', stroke: DARK, width: 40 },
    { path: circle(MIDDLE, 280, 32), fill: DARK },
    { path: `${circle(698, 272, 6)} ${circle(722, 272, 6)}`, fill: '#FFFFFF' },
  ],
  move: bounce(14, 700),
};

const halfCat: DotPoint[] = [
  { x: 794, y: 280 },
  { x: 854, y: 222, from: 19 },
  { x: 915, y: 165 },
  { x: 945, y: 291 },
  { x: 955, y: 375, from: 17 },
  { x: 945, y: 460 },
  { x: 910, y: 536, from: 15 },
  { x: 855, y: 600 },
  { x: 788, y: 648, from: 13 },
];
const cat: DotsPicture = {
  id: 'cat',
  points: [...only(MIDDLE, 280, EVEN), ...halfCat, { x: MIDDLE, y: 675 }, ...mirrored(halfCat)],
  fill: '#F2B56B',
  inFront: () => [
    { path: 'M840 270 L900 210 L918 290 Z M580 270 L520 210 L502 290 Z', fill: '#F7A8A0' },
    {
      move: blink(MIDDLE, 420),
      parts: [
        { path: `${circle(615, 420, 30)} ${circle(805, 420, 30)}`, fill: '#FFFFFF' },
        { path: `${circle(615, 420, 17)} ${circle(805, 420, 17)}`, fill: DARK },
      ],
    },
    { path: 'M684 490 H736 L710 520 Z', fill: RED },
    { path: 'M710 520 Q706 562 664 556 M710 520 Q714 562 756 556', stroke: DARK, width: 7 },
    {
      path: 'M600 510 L510 492 M600 535 L515 545 M820 510 L910 492 M820 535 L905 545',
      stroke: DARK,
      width: 5,
    },
  ],
  move: rock(MIDDLE, 640, 0.05, 600),
};

const halfCastle: DotPoint[] = [
  { x: 752, y: 320, from: 14 },
  { x: 752, y: 410, from: 14 },
  { x: 845, y: 410 },
  { x: 845, y: 290 },
  { x: 900, y: 175 },
  { x: 955, y: 290 },
  { x: 955, y: 413, from: 20 },
  { x: 955, y: 475, from: 12, to: 13 },
  { x: 955, y: 475, from: 16, to: 19 },
  { x: 955, y: 537, from: 20 },
  { x: 955, y: 660 },
  { x: 832, y: 660, from: 18 },
];
const castle: DotsPicture = {
  id: 'castle',
  points: [...halfCastle, ...only(MIDDLE, 660, ODD), ...mirrored(halfCastle)],
  fill: '#D3DCE3',
  inFront: () => [
    { path: 'M900 175 L955 290 H845 Z M520 175 L575 290 H465 Z', fill: RED },
    { path: 'M655 660 V570 A55 55 0 0 1 765 570 V660 Z', fill: BROWN },
    { path: circle(742, 595, 7), fill: YELLOW },
    {
      path: 'M880 400 V360 A20 20 0 0 1 920 360 V400 Z M500 400 V360 A20 20 0 0 1 540 360 V400 Z',
      fill: BLUE,
      stroke: OUTLINE,
      width: 6,
    },
  ],
  move: hop(16, 500),
};

/**
 * From top to bottom. With 11 to 14 dots it has two rows of branches, up to 18 three, then four. The
 * points in the middle of an edge come one by one, on the left (`later` 1) after the right.
 */
const treeSide = (later: 0 | 1): DotPoint[] => [
  { x: 790, y: 270, from: 14 + later, to: 14 },
  { x: 870, y: 370, to: 14 },
  { x: 780, y: 370, to: 14 },
  { x: 865, y: 478, from: 12 + later, to: 14 },

  { x: 780, y: 250, from: 18 + later, to: 18 },
  { x: 850, y: 330, from: 15, to: 18 },
  { x: 755, y: 330, from: 15, to: 18 },
  { x: 895, y: 450, from: 15, to: 18 },
  { x: 790, y: 450, from: 15, to: 18 },

  { x: 840, y: 274, from: 19 },
  { x: 755, y: 274, from: 19 },
  { x: 880, y: 378, from: 19 },
  { x: 780, y: 378, from: 19 },
  { x: 915, y: 482, from: 19 },
  { x: 805, y: 482, from: 19 },

  { x: 950, y: 585 },
  { x: 852, y: 585, from: 16 + later, to: 18 },
  { x: 852, y: 585, from: 20 + later },
  { x: 755, y: 585 },
  { x: 755, y: 672 },
];
const tree: DotsPicture = {
  id: 'tree',
  points: [{ x: MIDDLE, y: 170 }, ...treeSide(0), ...mirrored(treeSide(1))],
  fill: '#6DBB6B',
  inFront: () => [
    { path: 'M665 585 H755 V672 H665 Z', fill: BROWN },
    {
      path: [
        circle(710, 255, 13),
        circle(735, 345, 13),
        circle(675, 415, 13),
        circle(765, 480, 13),
        circle(625, 530, 13),
        circle(710, 535, 13),
        circle(835, 550, 13),
      ].join(' '),
      fill: RED,
    },
  ],
  move: rock(MIDDLE, 672, 0.05, 700),
};

const halfCrown: DotPoint[] = [
  { x: 765, y: 390 },
  { x: 832, y: 230 },
  { x: 870, y: 390 },
  { x: 955, y: 270 },
  { x: 945, y: 355, from: 17 },
  { x: 935, y: 440, from: 13, to: 16 },
  { x: 935, y: 440, from: 19 },
  { x: 925, y: 525, from: 17 },
  { x: 915, y: 610 },
  { x: 812, y: 610, from: 15 },
];
const crown: DotsPicture = {
  id: 'crown',
  points: [{ x: MIDDLE, y: 190 }, ...halfCrown, ...only(MIDDLE, 610, EVEN), ...mirrored(halfCrown)],
  fill: YELLOW,
  inFront: () => [
    { path: 'M489 475 H931 L921 560 H499 Z', fill: ORANGE },
    {
      move: twinkle(MIDDLE, 517),
      parts: [{ path: 'M710 480 L745 517 L710 554 L675 517 Z', fill: RED }],
    },
    { path: `${circle(590, 517, 22)} ${circle(830, 517, 22)}`, fill: BLUE },
  ],
  move: hop(16, 500),
};

/** In the order in which they follow each other. After the last one comes the first again. */
export const PICTURES = [house, fish, star, boat, rocket];
export const PICTURE_IDS = PICTURES.map(({ id }) => id);

/** From 11 dots on, the ones above take turns with these. They keep their 10 dots then. */
export const BIG_PICTURES = [butterfly, cat, castle, tree, crown];
export const ALL_PICTURES = PICTURES.flatMap((picture, i) => [picture, BIG_PICTURES[i]]);
const ALL_IDS = ALL_PICTURES.map(({ id }) => id);

/** The order for a child whose pictures may have this many dots. */
export const pictureIds = (count: number) => (count > 10 ? ALL_IDS : PICTURE_IDS);
