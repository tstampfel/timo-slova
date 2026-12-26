import type { DotPoint } from '../engine/dots';
import { drift, flicker, hop, liftOff, type Move, puff, rock } from '../reward/moves';
import type { Part } from '../reward/pictures';
import type { Point } from '../types';

// The pictures of "Spoji točke", on the 1280 x 800 screen of the design, all on its white paper.
// Each one has 5 to 10 dots and looks like the thing with any of these numbers. A picture with more
// dots gets more points here.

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

/** In the order in which they follow each other. After the last one comes the first again. */
export const PICTURES = [house, fish, star, boat, rocket];
export const PICTURE_IDS = PICTURES.map(({ id }) => id);
