// The rules of "Idemo se igrati!" are described under "The page Igre" in docs/ARCHITECTURE.md.

const EVERY = 2; // new letters or numbers from one offer to the next

/** `finished` letters or numbers now, and at the last offer. */
export function offerDue(finished: number, atLastOffer = 0): boolean {
  return finished - atLastOffer >= EVERY;
}

/** One of the open games: the first one that was not played yet, otherwise they take turns. */
export function gameToOffer(
  open: string[],
  played: string[],
  finished: number,
): string | undefined {
  const fresh = open.find((id) => !played.includes(id));
  return fresh ?? open[Math.floor(finished / EVERY) % open.length];
}
