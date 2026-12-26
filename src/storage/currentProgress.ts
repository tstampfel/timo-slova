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
export function finishNumber(value: number) {
  return change(({ numbers }) => {
    if (!numbers.includes(value)) numbers.push(value);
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
