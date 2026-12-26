import { RESULT_CARD } from '../count/layout';
import type { Point } from '../types';

// Places on the 1280 x 800 screen, from docs/design/Autobus.dc.html. The card is bigger than there,
// so that the child has room to write two digits. So the bus is higher up, and has two rows of five
// seats for ten passengers. The tablet's navigation bar covers the bottom 60, so everything that
// matters ends above 732.

export const WRITING = { left: 620, top: 356, ...RESULT_CARD };
/** "4 + 1" with its arrow, between Timo and the card. */
export const SUM = { left: 390, top: 436, width: 214, height: 204 };

/** The bus without its wheels. It stands always here, and the world drives past it. */
export const BUS = { left: 400, top: 114, width: 612, height: 210 };
export const WINDOWS = { left: 416, width: 510, height: 84, tops: [126, 216] };
export const DOOR = { left: 938, top: 216, width: 60, height: 102 };
export const WHEELS = { xs: [500, 850], y: 322, r: 26 };
export const ROAD = { top: 316, height: 74 };

/** A passenger around 0, 0, with its arms down and its feet. */
export const FIGURE = { left: -46, right: 46, top: -49, bottom: 45 };
export const FIGURE_SCALE = 0.84;

const PER_ROW = 5;

/** The seats in reading order, so that the child can count them. */
export const seatAt = (seat: number): Point => ({
  x: WINDOWS.left + ((seat % PER_ROW) + 0.5) * (WINDOWS.width / PER_ROW),
  y: WINDOWS.tops[Math.floor(seat / PER_ROW)] + WINDOWS.height / 2 + 2,
});

/** Where up to three stand at the stop, the first one next to the door. */
export const waitingAt = (place: number): Point => ({ x: 1062 + 78 * place, y: 292 });
/** The way in and out goes through here. */
export const IN_DOOR: Point = { x: DOOR.left + DOOR.width / 2, y: 280 };
export const SIGN = { x: 1254, top: 130, bottom: 330 };

/** From one stop to the next, as wide as the widest place that drives past. */
export const STOP_DISTANCE = 1600;
export const DRIVE_MS = 1800;
/** One passenger gets in or out. */
export const WALK_MS = 1100;
