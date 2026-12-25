// The letters and digits whose stroke order is checked, each with its source. Only these are
// offered to the child as new. To confirm one, add it here: nothing else has to change.
//
// The order, direction and number of the strokes follow the source. See "Stroke order" in
// docs/ARCHITECTURE.md. Never add pages or pictures of a book to the repo.

const WORKBOOK = 'Čitam i pišem 1, Pisančica A (Alfa)';
const MATHS_BOOK = 'Nina i Tino 1, part 2 (Profil Klett)';
const DECISION = 'design decision, not seen in a source';

/** By glyph ID. */
export const strokeOrderSources: Record<string, string> = {
  I: WORKBOOK,
  T: WORKBOOK,
  A: WORKBOOK,
  M: WORKBOOK,
  O: WORKBOOK,
  E: WORKBOOK,
  U: WORKBOOK,
  S: DECISION,
  L: WORKBOOK,
  N: WORKBOOK,
  V: WORKBOOK,
  K: WORKBOOK,
  C: DECISION,

  '0': MATHS_BOOK,
  '1': MATHS_BOOK,
  '2': DECISION,
  '3': DECISION,
  // 4 and 5 are not seen yet.
  '6': MATHS_BOOK,
  '7': MATHS_BOOK,
  '8': MATHS_BOOK,
  '9': MATHS_BOOK, // ours starts a little lower on the right and stays one line
};

export const checkedGlyphs = Object.keys(strokeOrderSources);
