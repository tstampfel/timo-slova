import { Group } from '@shopify/react-native-skia';
import { type SharedValue, useDerivedValue } from 'react-native-reanimated';

import type { World } from '../map/lettersMap';
import { Drawn } from '../reward/RewardDrawings';
import {
  BODY_COLORS,
  type Piece,
  PIECES,
  piecesOf,
  placeOfPiece,
  shapesOf,
  SHOULDER,
} from './drawings';
import { type PartName, partsOf } from './parts';

type Props = {
  world: World;
  parts: PartName[]; // the parts it has; all of partsOf(world) = finished
  awake?: boolean; // its eyes are open and it smiles
  /** Turns the right arm, in radians: 0 hangs down, about -1.6 is raised to wave. */
  arm?: SharedValue<number>;
};

/**
 * The robot friend of a world, its missing parts dashed. It is content for a Skia canvas, around
 * 0, 0 in the box ROBOT of drawings.ts; a Group outside gives it its place and size.
 */
export function RobotFriend({ world, parts, awake, arm }: Props) {
  const has = parts.flatMap(piecesOf);
  const missing = partsOf(world)
    .flatMap(piecesOf)
    .filter((piece) => !has.includes(piece));
  const draw = (piece: Piece) => (
    <Shapes key={piece} piece={piece} color={BODY_COLORS[world.name]} awake={awake} />
  );
  return (
    <>
      {missing.map((piece) => (
        <Drawn key={piece} {...placeOfPiece(piece)} />
      ))}
      {PIECES.filter((piece) => has.includes(piece)).map((piece) =>
        piece === 'rightArm' && arm ? (
          <Turning key={piece} arm={arm}>
            {draw(piece)}
          </Turning>
        ) : (
          draw(piece)
        ),
      )}
    </>
  );
}

/** One part alone, at its place in the robot. */
export function RobotPart({ world, part }: { world: World; part: PartName }) {
  const pieces = piecesOf(part);
  return PIECES.filter((piece) => pieces.includes(piece)).map((piece) => (
    <Shapes key={piece} piece={piece} color={BODY_COLORS[world.name]} />
  ));
}

function Shapes({ piece, color, awake }: { piece: Piece; color: string; awake?: boolean }) {
  return shapesOf(piece, color, awake).map((shape) => <Drawn key={shape.path} {...shape} />);
}

/** Apart, so that a robot without a moving arm has no shared value: see StillCanvas. */
function Turning({ arm, children }: { arm: SharedValue<number>; children: React.ReactNode }) {
  const transform = useDerivedValue(() => [{ rotate: arm.get() }]);
  return (
    <Group origin={SHOULDER} transform={transform}>
      {children}
    </Group>
  );
}
