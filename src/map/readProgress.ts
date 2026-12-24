import { freshProgress, loadProgress } from '../storage/progress';
import type { Progress } from '../types';

// TEMPORARY until #10 is merged: then delete this file and use currentProgress() instead, which
// also remembers what was finished in this run when the storage cannot be read.
/** Tries a failed read once more, then gives fresh progress. Never save what this returns. */
export function readProgress(): Promise<Progress> {
  return loadProgress()
    .catch(() => loadProgress())
    .catch(() => freshProgress());
}
