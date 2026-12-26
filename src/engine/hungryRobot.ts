import type { Glyph, Progress } from '../types';
import { pickLettersToWrite } from './listenWrite';
import { soundNear } from './nearSounds';
import { isDone } from './session';

// The rules of the game "Gladni robot" are described under "Learning loop" in docs/ARCHITECTURE.md.

const UNLOCKED_BY = 5; // finished letters with a picture
const ROUNDS = 4;
export const PICTURES = 3;
const GLOW_AFTER = 2; // misses

/** A picture that the child can give to the robot. */
export type Food = {
  word: string;
  letter: string; // the first one of the word; LJ, NJ and DŽ are one letter
  line: string; // voice line ID, only the word
  unclear: boolean; // a child may think of another word
};
export type HungryRound = { letter: Glyph; foods: Food[] };

function askable(progress: Progress, letters: Glyph[], foods: Food[]): Glyph[] {
  return letters.filter(({ id }) => isDone(progress, id) && foods.some((f) => f.letter === id));
}

export function hungryOpen(progress: Progress, letters: Glyph[], foods: Food[]): boolean {
  return askable(progress, letters, foods).length >= UNLOCKED_BY;
}

/** The rounds of one game, each with another letter, hard ones first. */
export function hungryRounds(
  progress: Progress,
  letters: Glyph[],
  foods: Food[],
  random = Math.random,
): HungryRound[] {
  const all = askable(progress, letters, foods);
  // The robot shows its letter, so one without a recording can be asked too.
  return pickLettersToWrite(progress, all, () => true, random, ROUNDS).map((letter) => {
    const mixed = shuffled(foods, random);
    const own = mixed.filter((food) => food.letter === letter.id);
    const shown = [own.find((food) => !food.unclear) ?? own[0]];
    // A wrong one is always clear: who thinks of another word may be right about its sound.
    for (const food of mixed) {
      if (shown.length === PICTURES) break;
      if (!food.unclear && shown.every((other) => soundsApart(other, food))) shown.push(food);
    }
    return { letter, foods: shuffled(shown, random) };
  });
}

const soundsApart = (a: Food, b: Food) =>
  a.letter !== b.letter && !soundNear(a.letter, b.letter);

function shuffled<Item>(items: Item[], random: () => number): Item[] {
  const left = [...items];
  return items.map(() => left.splice(Math.floor(random() * left.length), 1)[0]);
}

export type HungryGame = {
  rounds: HungryRound[];
  at: number; // the round that is played
  misses: number; // in this round
  tapped?: number; // the picture whose word is the first line of `say`
  say: string[]; // voice line IDs; a new list is said, also when it has the same lines
};

const question = ({ letter }: HungryRound) => ['hungry', letter.sound];

export function startHungry(rounds: HungryRound[], at = 0): HungryGame {
  return { rounds, at, misses: 0, say: question(rounds[at]) };
}

function isRight({ rounds, at }: HungryGame, place: number): boolean {
  const { letter, foods } = rounds[at];
  return foods[place].letter === letter.id;
}

/** The right picture was tapped. */
export const isFed = (game: HungryGame) => game.tapped !== undefined && isRight(game, game.tapped);

export const isGameOver = (game: HungryGame) => isFed(game) && game.at === game.rounds.length - 1;

/** Whether this picture shows that it is the right one. */
export const glowsFor = (game: HungryGame, place: number) =>
  !isFed(game) && game.misses >= GLOW_AFTER && isRight(game, place);

export function tapFood(game: HungryGame, place: number): HungryGame {
  if (isFed(game)) return game;
  const { letter, foods } = game.rounds[game.at];
  const { line } = foods[place];
  if (isRight(game, place)) return { ...game, tapped: place, say: [line, 'hungry-yum'] };
  const say = [line, 'help-shape', letter.sound]; // and the asked sound once more
  return { ...game, misses: game.misses + 1, tapped: place, say };
}

export function sayQuestion(game: HungryGame): HungryGame {
  if (isFed(game)) return game;
  return { ...game, tapped: undefined, say: question(game.rounds[game.at]) };
}

export function nextHungryRound(game: HungryGame): HungryGame {
  return isFed(game) && !isGameOver(game) ? startHungry(game.rounds, game.at + 1) : game;
}

/** The child left the app: what was said and shown last does not come back. */
export const leaveHungry = (game: HungryGame) =>
  isFed(game) ? nextHungryRound(game) : sayQuestion(game);
