import { SCENE } from '../word/scenes';
import {
  AGAIN,
  BUBBLE,
  CARD,
  CODE,
  DOOR,
  LEAF,
  placeLeft,
  SPEAKER,
  SURPRISE,
  TIMO,
  TITLE_END,
} from './layout';

const BUTTON = 96; // "Još jednom"
const TWO_LINES = 108; // the height of the bubble

test('the code is on the closed door, and above it when it is open', () => {
  expect(placeLeft(0)).toBeGreaterThan(LEAF.left);
  expect(placeLeft(2) + CODE.size).toBeLessThan(LEAF.left + 2 * LEAF.width);
  expect(CODE.top).toBeGreaterThan(LEAF.top);
  expect(CODE.raisedTop + CODE.size).toBeLessThan(DOOR.top);
});

test('the card is between Timo and the door, and ends above 732', () => {
  expect(CARD.left).toBeGreaterThan(BUBBLE.left + BUBBLE.width);
  expect(CARD.left).toBeGreaterThan(TIMO.left + TIMO.width);
  expect(CARD.left + CARD.width).toBeLessThan(DOOR.left);
  expect(CARD.top + CARD.height).toBeLessThan(732);
});

test('the speaker is between the bubble and Timo', () => {
  expect(BUBBLE.top).toBeGreaterThan(TITLE_END);
  expect(SPEAKER.top).toBeGreaterThan(BUBBLE.top + TWO_LINES);
  expect(SPEAKER.top + SPEAKER.side).toBeLessThan(TIMO.top);
});

test('what comes out hides neither Timo, the door nor the round arrow', () => {
  const height = (SURPRISE.width * SCENE.height) / SCENE.width;
  expect(SURPRISE.left).toBeGreaterThan(TIMO.left + TIMO.width);
  expect(SURPRISE.left + SURPRISE.width).toBeLessThan(DOOR.left);
  expect(SURPRISE.top + height).toBeLessThan(AGAIN.top);
  expect(AGAIN.top + BUTTON).toBeLessThan(732);
});
