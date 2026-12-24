/** Groups './voice/<line ID>/<any name>' files by line ID. */
export function groupByLine(files: string[]): Map<string, string[]> {
  const lines = new Map<string, string[]>();
  for (const file of files) {
    const id = file.split('/')[2];
    lines.set(id, [...(lines.get(id) ?? []), file]);
  }
  return lines;
}

/** Picks a random index below `count`, but never `last` when there is another choice. */
export function pickNext(count: number, last?: number, random = Math.random): number {
  if (last === undefined || count < 2) return Math.floor(random() * count);
  const step = 1 + Math.floor(random() * (count - 1));
  return (last + step) % count;
}
