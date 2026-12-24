const NUMBERS_PER_COMMAND: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, Q: 4, Z: 0 };

/**
 * For the content tests. Only absolute commands and no arcs, so every number is a coordinate. A curve never leaves
 * the box around its control points, so if every number is inside 0-100 the whole path is.
 */
export function isInsideBox(path: string): boolean {
  if (!/^M[^M]*$/.test(path)) return false; // one continuous line
  const commands = path.match(/[a-z][^a-z]*/gi) ?? [];
  return commands.every((command) => {
    const numbers = command
      .slice(1)
      .split(/[\s,]+/)
      .filter(Boolean)
      .map(Number);
    return (
      numbers.length === NUMBERS_PER_COMMAND[command[0]] && numbers.every((n) => n >= 0 && n <= 100)
    );
  });
}
