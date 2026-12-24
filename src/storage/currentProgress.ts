import type { Progress } from '../types';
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

/** For the letters map (#13), which shows what is done. */
export async function currentProgress(): Promise<Progress> {
  return (await currentRun()).progress;
}

/** Remembers a finished letter or digit, also when it cannot be saved. Never rejects. */
export async function finishGlyph(id: string, missesPerStroke: number[], now: Date) {
  const { progress, readable } = await currentRun();
  progress.glyphs[id] = { done: true, missesPerStroke, lastSeen: now.toISOString() };
  if (!readable) return;
  try {
    await saveProgress(progress);
  } catch (error) {
    console.warn('Could not save progress', error);
  }
}
