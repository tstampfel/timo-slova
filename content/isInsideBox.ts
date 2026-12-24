type Box = { left: number; right: number; top: number; bottom: number };

const WRITING_BOX: Box = { left: 0, right: 100, top: 0, bottom: 100 };
/** The part of the writing card that letters may use: wide letters and accents leave the writing box. */
export const CARD: Box = { left: -40, right: 140, top: -20, bottom: 120 };

const AXES: Record<string, string> = {
  M: 'xy',
  L: 'xy',
  H: 'x',
  V: 'y',
  C: 'xyxyxy',
  Q: 'xyxy',
  Z: '',
};

/**
 * For the content tests. Only absolute commands and no arcs, so every number is a coordinate. A curve never leaves
 * the box around its control points, so if every number is inside the box the whole path is.
 */
export function isInsideBox(path: string, box = WRITING_BOX): boolean {
  if (!/^M[^M]*$/.test(path)) return false; // one continuous line
  const commands = path.match(/[a-z][^a-z]*/gi) ?? [];
  return commands.every((command) => {
    const axes = AXES[command[0]];
    const numbers = command
      .slice(1)
      .split(/[\s,]+/)
      .filter(Boolean)
      .map(Number);
    return (
      numbers.length === axes?.length &&
      numbers.every((n, i) =>
        axes[i] === 'x' ? n >= box.left && n <= box.right : n >= box.top && n <= box.bottom,
      )
    );
  });
}
