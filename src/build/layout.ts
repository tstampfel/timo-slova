// Sizes from docs/design/SloziRijec.dc.html, on its 1280 x 800 screen. The cards are a little
// smaller than there, because a word may have five.

export const SIZE = 124; // of a card and of its place
const MIDDLE = 820; // of the scene and of both rows
const PLACE_GAP = 28;
const CARD_GAP = 20;

export const SCENE_BOX = { left: MIDDLE - 200, top: 118, width: 400 };
export const SPEAKER = { left: 1060, top: 184, size: 96 };
export const PLACES_TOP = 372;
export const CARDS_TOP = 580;

function row(count: number, gap: number): number[] {
  const start = MIDDLE - (count * (SIZE + gap) - gap) / 2;
  return Array.from({ length: count }, (_, i) => start + i * (SIZE + gap));
}

/** The left edge of every place, and of every card below them. */
export const placesOf = (count: number) => row(count, PLACE_GAP);
export const cardsOf = (count: number) => row(count, CARD_GAP);
