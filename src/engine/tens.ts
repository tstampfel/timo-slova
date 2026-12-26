import { countedAll, placeCog } from './counting';

// 11 to 20 are a full box of ten and some more: see "11 to 20" in docs/ARCHITECTURE.md.
// `cogs` are the tapped ones beside the box, in the order of the taps.

const BOX = 10;

export function hasFullBox(value: number): boolean {
  return value > BOX;
}

/** How many cogs there are beside the first box. */
export function restOf(value: number): number {
  return value - BOX;
}

/** A second full box counts as ten at once too. Returns the same array when the tap does nothing. */
export function tapCog(cogs: number[], cog: number, value: number): number[] {
  const rest = restOf(value);
  if (rest < BOX) return placeCog(cogs, cog, rest);
  return allTapped(cogs, value) ? cogs : Array.from({ length: BOX }, (_, i) => i);
}

export function allTapped(cogs: number[], value: number): boolean {
  return countedAll(cogs, restOf(value));
}
