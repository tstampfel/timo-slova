import { lineLength, pathToPoints } from '../strokes/path';
import type { Point } from '../types';

// Where things stand on the two maps, on the 1280 x 800 screen of docs/design/Put.dc.html. The world
// cards start at 656, so the path of the letters is higher and flatter than in the design.

/** Middle points of the letters. A world with fewer letters uses the first ones. */
export const SPOTS: Point[] = [
  { x: 330, y: 450 },
  { x: 475, y: 424 },
  { x: 625, y: 450 },
  { x: 775, y: 424 },
  { x: 915, y: 440 },
];

const ROAD_START = 'M150 490';
/** One curve to each spot, and the way down to the star of the magic word, below the robot card. */
const CURVES = [
  'C230 510 270 466 330 450',
  'C390 434 425 424 475 424',
  'C525 424 570 450 625 450',
  'C680 450 720 424 775 424',
  'C830 424 865 432 915 440',
  'C950 446 960 526 1045 526 C1095 526 1130 535 1172 560',
];
const roadTo = (curves: number) => [ROAD_START, ...CURVES.slice(0, curves)].join(' ');
export const ROAD = roadTo(CURVES.length);
export const ROAD_WIDTH = 54;

const lengthTo = (curves: number) => lineLength(pathToPoints(roadTo(curves)));
/** The part of the road, from 0 to 1, up to each spot. */
export const ROAD_PARTS = SPOTS.map((_, i) => lengthTo(i + 1) / lengthTo(CURVES.length));

/** The yellow letter, "Kreni!" and Timo. */
export const YELLOW_SIZE = 152;
export const TIMO_WIDTH = 156;
export const START = { width: 272, height: 84, top: 552 };
/** The top left corner of Timo above a letter. At the last one he makes room for the robot card. */
export const TIMO_SPOTS = SPOTS.map(({ x, y }, i) => ({
  x: x - TIMO_WIDTH / 2 - (i === 4 ? 30 : 0),
  y: y - 282, // clear of the letter, also in a pulse
}));

/** On the numbers map: Timo, and the wheels in rows of five. They stay below the button "Igre". */
export const NUMBERS_TIMO = { x: 45, y: 264, width: 220 };
export const NUMBERS_START_LEFT = 19; // of "Kreni!"
export const NUMBERS = { left: 286, top: 171, gap: 35, rowGap: 12 };
export const WHEEL_SIZE = 160;
/** The arrows between the two pages: below 10, and below 16. No number is there on either page. */
export const NUMBERS_ARROWS = { next: { left: 1133, top: 555 }, back: { left: 353, top: 555 } };
export const ARROW_SIZE = 80;
export const NEXT_WHEEL = 1.15; // the next number is bigger than the others

/** The button "Igre" on both maps, and the card of the game that Timo offers. */
export const GAMES_BUTTON = { left: 1040, top: 24, width: 208, height: 96 };
export const OFFER = { width: 208, height: 154 };
export const OFFER_PLACES = { letters: { left: 20, top: 150 }, numbers: { left: 51, top: 100 } };

/** On the letters map: the robot card with its count below, and the star of the magic word. */
export const ROBOT_CARD = { left: 1040, top: 150, width: 208, height: 300 };
export const ROBOT_COUNT = { gap: 8, height: 32 };
export const WORD_STAR = { left: 1112, top: 500, width: 120, height: 120 };

/** Only background, in the free sky between the title and the button "Igre". */
export const SUN = { x: 930, y: 90, radius: 66 };

/** The biggest sizes in a pop and in the pulse, as a part of the normal size. */
export const POP_PEAK = 1.25;
export const START_PEAK = 1.1; // there is not much room around "Kreni!"
export const PULSE_PEAK = 1.07;
export const OFFER_PEAK = 1.02; // on the numbers map it is close to Timo and the house
export const ROBOT_PEAK = 1.04; // the robot card and its count, while a part waits
export const GAMES_PEAK = 1.1; // the button bounces with the offer

/** The stars beside the next letter or number: middle point, from its middle, and reach. */
export type Star = { x: number; y: number; reach: number };
export const STARS: Star[] = [
  { x: -80, y: -74, reach: 28 },
  { x: 74, y: -78, reach: 22 },
];

/**
 * On the numbers map Timo stands to the left of 1 and 6, and 5 and 10 are at the edge of the
 * screen. The second page has the same places. The star on that side goes to the opposite corner.
 */
export function starsOfNumber(value: number): Star[] {
  const column = value % 5;
  const full = column === 1 ? -1 : column === 0 ? 1 : 0;
  return STARS.map((star) =>
    Math.sign(star.x) === full ? { ...star, x: -star.x, y: -star.y } : star,
  );
}
