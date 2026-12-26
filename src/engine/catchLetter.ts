import type { Glyph, Progress } from '../types';
import { pickLettersToWrite } from './listenWrite';
import { soundNear } from './nearSounds';
import { isDone } from './session';

// The rules of the game "Ulovi slovo!" are described under "Learning loop" in docs/ARCHITECTURE.md.

const UNLOCKED_BY = 4; // finished letters
const ROUNDS = 3;
const RIGHT = 2; // balloons with the letter of the round
export const BALLOONS = 6;
const GLOW_AFTER = 2; // wrong taps

// Never on the screen together: a letter of two signs and one that looks like a part of it.
const TWO_SIGNS = ['LJ', 'NJ', 'DŽ'];
const PARTS = ['L', 'N', 'J', 'D', 'Ž'];

type CanSay = (sound: string) => boolean;
export type CatchRound = { letter: Glyph; balloons: Glyph[] };

/** The letters of the game. One that Timo cannot say is on no balloon: each says its sound. */
function playable(progress: Progress, letters: Glyph[], canSay: CanSay): Glyph[] {
  return letters.filter(({ id, sound }) => isDone(progress, id) && canSay(sound));
}

/** Also closed when Timo can say fewer than three of the finished letters. */
export function catchLetterOpen(progress: Progress, letters: Glyph[], canSay: CanSay): boolean {
  const finished = letters.filter(({ id }) => isDone(progress, id));
  return finished.length >= UNLOCKED_BY && playable(progress, letters, canSay).length >= ROUNDS;
}

/** The rounds of one game, each with another letter, hard ones first. */
export function catchRounds(
  progress: Progress,
  letters: Glyph[],
  canSay: CanSay,
  random = Math.random,
): CatchRound[] {
  const all = playable(progress, letters, canSay);
  return pickLettersToWrite(progress, letters, canSay, random).map((letter) => {
    const wrong = wrongLetters(letter, all, random);
    // With few letters the wrong ones come twice.
    const others = Array.from({ length: BALLOONS - RIGHT }, (_, i) => wrong[i % wrong.length]);
    const right = Array.from({ length: RIGHT }, () => letter);
    return { letter, balloons: shuffled([...right, ...others], random) };
  });
}

/** Up to four different letters that may be shown with `letter` and with each other. */
function wrongLetters(letter: Glyph, all: Glyph[], random: () => number): Glyph[] {
  const shown = [letter];
  for (const one of shuffled(all, random)) {
    if (shown.length > BALLOONS - RIGHT) break;
    if (shown.every((other) => other !== one && !areApart(other.id, one.id))) shown.push(one);
  }
  return shown.slice(1);
}

/** Whether two letters must not be on the screen together. */
export function areApart(a: string, b: string): boolean {
  const partOf = (one: string, two: string) => PARTS.includes(one) && TWO_SIGNS.includes(two);
  return soundNear(a, b) || partOf(a, b) || partOf(b, a);
}

export function shuffled<Item>(items: Item[], random: () => number): Item[] {
  const left = [...items];
  return items.map(() => left.splice(Math.floor(random() * left.length), 1)[0]);
}

export type CatchGame = {
  rounds: CatchRound[];
  at: number; // the round that is played
  popped: number[]; // balloons of this round
  misses: number; // in this round
  tapped?: number; // the balloon whose sound is the first line of `say`
  say: string[]; // voice line IDs; a new list is said, also when it has the same lines
};

export function startCatching(rounds: CatchRound[], at = 0): CatchGame {
  const say = ['catch-letter', rounds[at].letter.sound];
  return { rounds, at, popped: [], misses: 0, say };
}

const isRight = ({ rounds, at }: CatchGame, balloon: number) =>
  rounds[at].balloons[balloon] === rounds[at].letter;

export const isRoundDone = ({ popped }: CatchGame) => popped.length === RIGHT;

export const isOver = (game: CatchGame) => isRoundDone(game) && game.at === game.rounds.length - 1;

/** Every balloon popped so far in this game. */
export function allPopped({ rounds, at, popped }: CatchGame) {
  return rounds
    .slice(0, at + 1)
    .flatMap(({ letter, balloons }, round) =>
      balloons.flatMap((one, balloon) =>
        one === letter && (round < at || popped.includes(balloon)) ? [{ round, balloon }] : [],
      ),
    );
}

/** Whether this balloon shows that it is a right one. */
export const glows = (game: CatchGame, balloon: number) =>
  game.misses >= GLOW_AFTER && isRight(game, balloon);

export function tapBalloon(game: CatchGame, balloon: number): CatchGame {
  if (isRoundDone(game) || game.popped.includes(balloon)) return game;
  const { letter, balloons } = game.rounds[game.at];
  const { sound } = balloons[balloon];
  if (!isRight(game, balloon)) {
    const say = [sound, letter.sound]; // and the asked one once more
    return { ...game, misses: game.misses + 1, tapped: balloon, say };
  }
  const next = { ...game, popped: [...game.popped, balloon], tapped: balloon, say: [sound] };
  return isRoundDone(next) ? { ...next, say: [sound, 'bravo'] } : next;
}

export function sayAgain(game: CatchGame): CatchGame {
  if (isRoundDone(game)) return game;
  return { ...game, tapped: undefined, say: [game.rounds[game.at].letter.sound] };
}

export function nextCatchRound(game: CatchGame): CatchGame {
  return isRoundDone(game) && !isOver(game) ? startCatching(game.rounds, game.at + 1) : game;
}
