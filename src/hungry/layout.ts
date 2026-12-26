// Sizes from docs/design/GladniRobot.dc.html, on its 1280 x 800 screen.

export const CARD = { width: 270, height: 226 };
export const PLACES = [350, 650, 950].map((left) => ({ left, top: 446 }));

export const ROBOT_AT = { x: 720, y: 268 };
export const MOUTH = { x: ROBOT_AT.x, y: ROBOT_AT.y - 70 };
/** The letter in the raised hand of the robot. */
export const TILE = { left: 850, top: 130, size: 124 };
