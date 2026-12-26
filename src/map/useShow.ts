import { useEffect, useState } from 'react';

/** The steps after a lesson, in their order, and how long each one takes. */
const STEP_MS = {
  open: 400, // the lesson still slides away, so nothing moves yet
  bounce: 300, // the finished one turns green
  path: 500, // fills on to the next letter
  card: 400, // the card of the next world bounces; then the map moves there
  pop: 550, // the next one pops up
  hop: 400, // Timo hops to it and invites the child
};
export type Step = keyof typeof STEP_MS;
const ORDER = [...(Object.keys(STEP_MS) as Step[]), 'start'] as const; // 'start' has no end

/**
 * Plays `steps`, once for every new array, and tells whether the map is at a step or past it. At
 * 'start' the show is over and "Kreni!" is there. Without steps it is there at once.
 */
export function useShow(steps: Step[]): (step: (typeof ORDER)[number]) => boolean {
  const [at, setAt] = useState({ steps, count: 0 });
  // A new visit begins with its first step, also in the render before the effect.
  const now = steps[at.steps === steps ? at.count : 0] ?? 'start';

  useEffect(() => {
    let ms = 0;
    const timers = steps.map((step, i) => {
      ms += STEP_MS[step];
      return setTimeout(() => setAt({ steps, count: i + 1 }), ms);
    });
    return () => timers.forEach(clearTimeout);
  }, [steps]);

  return (step) => ORDER.indexOf(step) <= ORDER.indexOf(now);
}
