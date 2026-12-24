// The rules are described under "Numbers" in docs/ARCHITECTURE.md.
// `cogs` are the pegs that hold a cog, in the order the child placed them.

export function pegCount(value: number): number {
  return value <= 5 ? 5 : 10;
}

/** Returns the same array when the tap does nothing. */
export function placeCog(cogs: number[], peg: number, value: number): number[] {
  if (countedAll(cogs, value) || cogs.includes(peg)) return cogs;
  return [...cogs, peg];
}

export function countedAll(cogs: number[], value: number): boolean {
  return cogs.length >= value;
}
