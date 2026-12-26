// The rules of "Idemo se igrati!" are described under "The page Igre" in docs/ARCHITECTURE.md.

const EVERY = 2; // new letters or numbers from one offer to the next

/** `finished` letters or numbers now, and at the last offer. */
export function offerDue(finished: number, atLastOffer = 0): boolean {
  return finished - atLastOffer >= EVERY;
}

/**
 * One of the `open` games, but not the `last` offered one while there is another: the first one
 * that was not played yet, otherwise the one after the last.
 */
export function gameToOffer(open: string[], played: string[], last?: string): string | undefined {
  const fresh = open.find((id) => id !== last && !played.includes(id));
  return fresh ?? open[(open.indexOf(last ?? '') + 1) % open.length];
}
