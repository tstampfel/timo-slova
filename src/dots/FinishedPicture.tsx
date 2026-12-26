import type { Point } from '../types';
import { inkPath, RewardPicture } from '../reward/RewardDrawings';
import type { Part } from '../reward/pictures';
import { useClock } from '../ui/useClock';
import { INK_UNIT, LINE } from './DotsCanvas';
import { type DotsPicture, outline } from './pictures';

const INK = { x: 0, y: 0, width: 100 * INK_UNIT, height: 100 * INK_UNIT };
const line = { stroke: LINE.color, width: LINE.width };

type Props = { picture: DotsPicture; dots: Point[]; lines: Point[][] };

/**
 * A picture in its colours, moving, inside a Skia canvas of 1280 x 800. The lines are those of the
 * child, in ink units; only the way from the last dot back to the first one is added.
 */
export function FinishedPicture({ picture, dots, lines }: Props) {
  const { ms } = useClock();
  const { fill, behind = [], inFront, move } = picture;
  const [first, last] = [dots[0], dots[dots.length - 1]];
  const parts: Part[] = [
    ...behind,
    { path: outline(dots), fill },
    ...inFront(dots),
    { path: `M${last.x} ${last.y} L${first.x} ${first.y}`, ...line },
    ...lines.map((drawn) => ({ path: inkPath(drawn, INK), ...line })),
  ];
  // A reward picture without ink. `still` only means that it does not grow; it moves with `ms`.
  const whole = { letter: INK, behind: [{ move, parts }] };
  return <RewardPicture picture={whole} strokes={[]} ink={[]} ms={ms} still />;
}
