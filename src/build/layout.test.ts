import { MOST_CARDS } from '../engine/buildWord';
import { CARDS_TOP, cardsOf, PLACES_TOP, placesOf, SCENE_BOX, SIZE, SPEAKER } from './layout';

const GLOW = 8; // the ring around a card
const TIMO = 380; // the right edge of his bubble and his claws
const HEIGHT = 240 / 420; // of the scene, for its width

test.each([3, 4, 5])('a word of %i cards: nothing touches, and all is on the screen', (count) => {
  expect(count).toBeLessThanOrEqual(MOST_CARDS);
  for (const row of [placesOf(count), cardsOf(count + 1)]) {
    for (const [i, left] of row.entries()) {
      if (i > 0) expect(left - row[i - 1] - SIZE).toBeGreaterThanOrEqual(2 * GLOW);
      expect(left - GLOW).toBeGreaterThan(TIMO);
      expect(left + SIZE + GLOW).toBeLessThan(1280);
    }
  }
  expect(placesOf(count)).toHaveLength(count);
});

test('the scene, the places and the cards are below each other, above the navigation bar', () => {
  expect(SCENE_BOX.top + SCENE_BOX.width * HEIGHT).toBeLessThan(PLACES_TOP);
  expect(PLACES_TOP + SIZE + GLOW).toBeLessThan(CARDS_TOP - GLOW);
  expect(CARDS_TOP + SIZE + GLOW).toBeLessThan(732);
});

test('the speaker is beside the scene and above the places', () => {
  expect(SPEAKER.left).toBeGreaterThan(SCENE_BOX.left + SCENE_BOX.width);
  expect(SPEAKER.left + SPEAKER.size).toBeLessThan(1280);
  expect(SPEAKER.top + SPEAKER.size).toBeLessThan(PLACES_TOP);
});
