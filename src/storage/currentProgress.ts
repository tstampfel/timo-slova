import { afterRightSum, type Sum } from '../engine/adding';
import { afterRightRound } from '../engine/feedTimo';
import { datesOfNumbers } from '../engine/session';
import { hasFullBox } from '../engine/tens';
import { afterRightTaking, type Taking } from '../engine/taking';
import type { Offer, Progress } from '../types';
import { freshProgress, loadProgress, saveProgress } from './progress';

// The progress of this run of the app. It is read once; after that, memory is the truth.
let run: Promise<{ progress: Progress; readable: boolean }> | undefined;

function currentRun() {
  run ??= loadProgress()
    .catch(loadProgress) // once more
    .then(
      (progress) => ({ progress, readable: true }),
      // What is saved may still be good, so nothing is saved over it until the app starts again.
      () => ({ progress: freshProgress(), readable: false }),
    );
  return run;
}

/** For the maps, which show what is done. */
export async function currentProgress(): Promise<Progress> {
  return (await currentRun()).progress;
}

/** Remembers a finished letter or digit, also when it cannot be saved. Never rejects. */
export function finishGlyph(id: string, missesPerStroke: number[], now: Date) {
  return change((progress) => {
    progress.glyphs[id] = { done: true, missesPerStroke, lastSeen: now.toISOString() };
  });
}

/** Remembers a counted number, also when it cannot be saved. Never rejects. */
export function finishNumber(value: number, now = new Date()) {
  return change((progress) => {
    if (!progress.numbers.includes(value)) progress.numbers.push(value);
    // Before the first number from 11 on, the dates of the digits count.
    if (!hasFullBox(value) && !progress.numberSeen) return;
    progress.numberSeen = { ...progress.numberSeen, [value]: now.toISOString() };
  });
}

/** To be called before a digit of 11 to 20 is written: see datesOfNumbers. Never rejects. */
export function keepNumberDates() {
  return change((progress) => {
    progress.numberSeen = datesOfNumbers(progress);
  });
}

/** Remembers a finished word as the last one made, also when it cannot be saved. Never rejects. */
export function finishWord(id: string) {
  return change((progress) => {
    progress.words = [...progress.words.filter((made) => made !== id), id];
  });
}

/** Remembers that a game was played, also when it cannot be saved. Never rejects. */
export function finishGame(id: string) {
  return change((progress) => addGame(progress, id));
}

/** The same for "Spoji točke", with the finished picture, so that the next one follows. */
export function finishDots(picture: string) {
  return change((progress) => {
    addGame(progress, 'connect-dots');
    progress.lastDots = picture;
  });
}

function addGame(progress: Progress, id: string) {
  progress.games ??= [];
  if (!progress.games.includes(id)) progress.games.push(id);
}

/** Remembers a right sum of "Stroj za zbrajanje", also when it cannot be saved. Never rejects. */
export function finishSum(sum: Sum) {
  return change((progress) => {
    progress.addingRight = afterRightSum(progress.addingRight ?? 0, sum);
  });
}

/** Remembers a right answer of "Miš i sir", also when it cannot be saved. Never rejects. */
export function finishTaking(taking: Taking) {
  return change((progress) => {
    progress.takingRight = afterRightTaking(progress.takingRight ?? 0, taking);
  });
}

/** Remembers a round of "Nahrani Timu" without a miss, also when it cannot be saved. Never rejects. */
export function finishFeedRound() {
  return change((progress) => {
    progress.feedingRight = afterRightRound(progress.feedingRight ?? 0);
  });
}

/** Counts a finished puzzle of "Slagalica", also when it cannot be saved. Never rejects. */
export function finishJigsaw(last: boolean) {
  return change((progress) => {
    progress.jigsawsDone = (progress.jigsawsDone ?? 0) + 1;
    if (last) addGame(progress, 'jigsaw');
  });
}

/** Remembers that the part of this letter is on its robot, also when it cannot be saved. Never rejects. */
export function addRobotPart(letter: string) {
  return change((progress) => {
    progress.robotParts ??= [];
    if (!progress.robotParts.includes(letter)) progress.robotParts.push(letter);
  });
}

/** Remembers that the robot of this world is awake, also when it cannot be saved. Never rejects. */
export function wakeRobot(world: string) {
  return change((progress) => {
    progress.robotsAwake ??= [];
    if (!progress.robotsAwake.includes(world)) progress.robotsAwake.push(world);
  });
}

/** Remembers the game Timo offered on a map, also when it cannot be saved. Never rejects. */
export function gameOffered(section: 'letters' | 'numbers', offer: Offer) {
  return change((progress) => {
    progress.lastOffer = { ...progress.lastOffer, [section]: offer };
  });
}

async function change(edit: (progress: Progress) => void) {
  const { progress, readable } = await currentRun();
  edit(progress);
  if (!readable) return;
  try {
    await saveProgress(progress);
  } catch (error) {
    console.warn('Could not save progress', error);
  }
}
