// Places on the 1280 x 800 screen, from docs/design/CarobnaVrata.dc.html. The card is a little larger
// than there and the speaker stands above Timo, away from the hand that writes. The tablet's
// navigation bar covers the bottom 60, so everything that matters ends above 732.

export const FLOOR = 690;
export const TITLE_END = 92;
export const BUBBLE = { left: 32, top: 104, width: 352 };
export const SPEAKER = { left: 158, top: 236, side: 96 };
export const TIMO = { left: 76, top: 362, width: 260 };
export const CARD = { left: 400, top: 130, width: 440, height: 470 };

/** The door with its frame, and one of the two leaves in it. */
export const DOOR = { left: 880, top: 130, width: 340 };
export const LEAF = { left: 906, top: 156, width: 144, height: FLOOR - 156 };

/** The plate with the places of the code. It rises above the door when that opens. */
export const CODE = { left: 930, top: 318, size: 72, step: 84, raisedTop: 34 };
export const placeLeft = (place: number) => CODE.left + CODE.step * place; // counted from 0

/** What came out of the door, where the card was. Its height is that of a scene. */
export const SURPRISE = { left: 385, top: 230, width: 470 };
export const AGAIN = { left: 572, top: 612 };
