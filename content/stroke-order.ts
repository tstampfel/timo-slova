// The letters and digits whose stroke order is checked, each with its source. Only these are
// offered to the child as new. To confirm one, add it here: nothing else has to change.
//
// The order, direction and number of the strokes follow the source. Where the note says "order:
// design decision", the source has arrows for the start and direction of each line, but does not
// show which line comes first. See "Stroke order" in docs/ARCHITECTURE.md. Never add pages or
// pictures of a book to the repo.

const WORKBOOK = 'Čitam i pišem 1, Pisančica A (Alfa)';
const MATHS_BOOK = 'Nina i Tino 1, part 2 (Profil Klett)';
// Profil Klett, first grade. The publisher shows these pages openly, under profil-klett.hr/prelistaj/:
// - 2, 3, 4, 5: maths, part 1, pages 24, 27, 31 and 35 (nina-i-tino-1-matematika-1-dio)
// - S, Š, P, R: reading book, part 1, pages 124-143 (nina-i-tino-1-hrvatski-1-dio)
// - the other letters: reading book, part 2, pages 10-83 (nina-i-tino-hrvatski-jezik-1-2-dio)
const NINA_I_TINO = 'direction: Nina i Tino 1; order: design decision';

/** By glyph ID. */
export const strokeOrderSources: Record<string, string> = {
  I: WORKBOOK,
  T: WORKBOOK,
  A: WORKBOOK,
  M: WORKBOOK,
  O: WORKBOOK,
  E: WORKBOOK,
  U: 'one line: decision of the owner; both school books show two lines',
  S: NINA_I_TINO,
  L: WORKBOOK,
  N: WORKBOOK,
  V: WORKBOOK,
  K: WORKBOOK,
  J: NINA_I_TINO,
  R: NINA_I_TINO,
  P: NINA_I_TINO,
  D: NINA_I_TINO,
  B: NINA_I_TINO,
  Z: NINA_I_TINO,
  G: NINA_I_TINO,
  C: NINA_I_TINO,
  H: NINA_I_TINO,
  F: NINA_I_TINO,
  Č: NINA_I_TINO,
  Ć: NINA_I_TINO,
  Š: NINA_I_TINO,
  Ž: NINA_I_TINO,
  Đ: NINA_I_TINO,
  LJ: NINA_I_TINO,
  NJ: NINA_I_TINO, // there the right side of N goes up; ours goes down, as in the workbook
  DŽ: NINA_I_TINO, // D and Z were seen; the mark is the same as on Ž

  '0': MATHS_BOOK,
  '1': MATHS_BOOK,
  '2': NINA_I_TINO,
  '3': NINA_I_TINO,
  '4': NINA_I_TINO,
  '5': NINA_I_TINO,
  '6': MATHS_BOOK,
  '7': MATHS_BOOK,
  '8': MATHS_BOOK,
  '9': MATHS_BOOK, // ours starts a little lower on the right and stays one line
};

export const checkedGlyphs = Object.keys(strokeOrderSources);
