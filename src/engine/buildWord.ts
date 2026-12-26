import type { Glyph, Progress, Word } from '../types';
import { areApart } from './catchLetter';
import { isDone, madeWords } from './session';
import { shuffled } from './steps';

// The rules of the game "Složi riječ" are described under "Learning loop" in docs/ARCHITECTURE.md.

const WORDS = 2; // in a game, and as many must be finished to open it
export const MOST_CARDS = 5; // of a word
const FEWEST_CARDS = 3;
const GLOW_AFTER = 2; // misses at one place
const NEXT_MS = 2000; // after a right card, before Timo asks for the next one
const REMIND_MS = 8000; // without a tap, before he asks once more
const MOST_ASKED = 2; // times by himself at one place

export type BuildRound = { word: Word; cards: Glyph[] }; // the letters of the word and a wrong one

const glyphsOf = ({ glyphs }: Word, letters: Glyph[]) =>
  glyphs.map((id) => letters.find((letter) => letter.id === id)!);

/** The finished letters that can be the wrong card of a word. */
const wrongFor = (word: Word, progress: Progress, letters: Glyph[]) =>
  letters.filter(
    ({ id }) =>
      isDone(progress, id) && word.glyphs.every((other) => other !== id && !areApart(other, id)),
  );

/** Never the private word: it has no picture of its own, so the child could only guess it. */
function playable(progress: Progress, words: Word[], letters: Glyph[]): Word[] {
  return madeWords(progress, words).filter(
    (word) =>
      word.id !== 'private' &&
      word.glyphs.length >= FEWEST_CARDS &&
      word.glyphs.length <= MOST_CARDS &&
      word.glyphs.every((id) => isDone(progress, id)) &&
      wrongFor(word, progress, letters).length > 0,
  );
}

export function buildWordOpen(progress: Progress, words: Word[], letters: Glyph[]): boolean {
  return playable(progress, words, letters).length >= WORDS;
}

/**
 * The two words of a game: a shortest one, then a longer one if there is one. Those of the game
 * before, `last`, come again only when there are too few others.
 */
export function buildRounds(
  progress: Progress,
  words: Word[],
  letters: Glyph[],
  last: string[] = [],
  random = Math.random,
): BuildRound[] {
  const mixed = shuffled(playable(progress, words, letters), random);
  const others = mixed.filter(({ id }) => !last.includes(id));
  const before = last.flatMap((id) => mixed.find((word) => word.id === id) ?? []);
  const missing = Math.max(0, WORDS - others.length);
  // The sort is stable, so words of the same length stay mixed.
  const [first, ...rest] = [...others, ...before.slice(0, missing)].sort(
    (a, b) => a.glyphs.length - b.glyphs.length,
  );
  const longer = rest.filter(({ glyphs }) => glyphs.length > first.glyphs.length);
  const [second] = longer.length > 0 ? shuffled(longer, random) : rest;
  return [first, second].map((word) => {
    const [wrong] = shuffled(wrongFor(word, progress, letters), random);
    return { word, cards: shuffled([...glyphsOf(word, letters), wrong], random) };
  });
}

export type BuildGame = {
  rounds: BuildRound[];
  at: number; // the round that is played
  placed: number[]; // the cards that are in their places, in the order of the word
  misses: number; // at this place
  asked: number; // how often Timo has told what to do at this place
  tapped?: number; // the card whose sound is the first line of `say`
  say: string[]; // voice line IDs; a new list is said, also when it has the same lines
  sounding: boolean; // the word is finished, and is sounded out now
};

export function startBuilding(rounds: BuildRound[], at = 0): BuildGame {
  return { rounds, at, placed: [], misses: 0, asked: 1, say: ['build-word'], sounding: false };
}

/** What Timo asks at this place. */
export const buildQuestion = ({ placed }: BuildGame) =>
  placed.length === 0 ? 'build-word' : 'build-next';

/** Either card of a letter that is in the word twice is right. */
function isRight({ rounds, at, placed }: BuildGame, card: number): boolean {
  const { word, cards } = rounds[at];
  return !placed.includes(card) && cards[card].id === word.glyphs[placed.length];
}

export const isPlaced = ({ placed }: BuildGame, card: number) => placed.includes(card);

export const isBuilt = ({ rounds, at, placed }: BuildGame) =>
  placed.length === rounds[at].word.glyphs.length;

export const isLastBuilt = (game: BuildGame) => isBuilt(game) && game.at === game.rounds.length - 1;

/** Whether this card shows that it is the next one. */
export const glowsNow = (game: BuildGame, card: number) =>
  game.misses >= GLOW_AFTER && isRight(game, card);

export function tapCard(game: BuildGame, card: number): BuildGame {
  if (isBuilt(game) || isPlaced(game, card)) return game;
  const { sound } = game.rounds[game.at].cards[card];
  if (isRight(game, card)) {
    const placed = [...game.placed, card];
    return { ...game, placed, misses: 0, asked: 0, tapped: card, say: [sound] };
  }
  const { misses, asked } = game;
  const say = [sound, 'help-shape'];
  return { ...game, misses: misses + 1, asked: Math.max(asked, 1), tapped: card, say };
}

/** How long Timo waits for a tap when he has said everything. Without a number he says no more. */
export function waitBeforeAsking(game: BuildGame): number | undefined {
  if (isBuilt(game) || game.asked >= MOST_ASKED) return undefined;
  return game.asked === 0 ? NEXT_MS : REMIND_MS;
}

/** The child has waited: see waitBeforeAsking. */
export const askByItself = (game: BuildGame) => ask(game, game.asked + 1);

/** The child has tapped the speaker. */
export const askAgain = (game: BuildGame) => ask(game, Math.max(game.asked, 1));

function ask(game: BuildGame, asked: number): BuildGame {
  return isBuilt(game) ? game : { ...game, asked, tapped: undefined, say: [buildQuestion(game)] };
}

/** The sound of the last card is over. */
export const soundOut = (game: BuildGame): BuildGame =>
  isBuilt(game) && !game.sounding ? { ...game, sounding: true } : game;

export function nextBuildRound(game: BuildGame): BuildGame {
  return game.sounding && !isLastBuilt(game) ? startBuilding(game.rounds, game.at + 1) : game;
}

/** The child left the app: what was said and shown last does not come back. */
export const leaveBuilding = (game: BuildGame) => (isBuilt(game) ? soundOut(game) : askAgain(game));
