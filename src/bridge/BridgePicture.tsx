import { Group, Path } from '@shopify/react-native-skia';
import { useSharedValue } from 'react-native-reanimated';

import { WORLDS } from '../map/lettersMap';
import { partsOf } from '../robot/parts';
import { RobotFriend } from '../robot/RobotFriend';
import { BOX, GAZES, POSES } from '../timo/poses';
import { Robot } from '../timo/Robot';
import { StillCanvas } from '../ui/StillCanvas';
import { FRIEND_PLACE, plankPath, River } from './BridgeDrawings';
import { TIMO, timoLeft } from './layout';

export const PICTURE = { width: 320, height: 166 };
// The part of the screen that is seen: from Timo's claw to that of the robot friend, and from their
// antennas down into the water.
const SEEN = { left: 120, top: 200, width: 1160 };

/** "Most za Timu" on the page "Igre": Timo and the robot friend on the two sides of the river. */
export const BridgePicture = () => (
  <StillCanvas style={PICTURE} pointerEvents="none">
    <BridgeDrawing />
  </StillCanvas>
);

export const BridgeDrawing = () => (
  <Group
    transform={[
      { scale: PICTURE.width / SEEN.width },
      { translateX: -SEEN.left },
      { translateY: -SEEN.top },
    ]}
  >
    <River planks={0} />
    {[0, 1, 2, 3, 4].map((plank) => (
      <Group key={plank}>
        <Path path={plankPath(plank)} color="#C98A4B" />
        <Path path={plankPath(plank)} color="#34495A" style="stroke" strokeWidth={8} />
      </Group>
    ))}
    <Group
      transform={[
        { translateX: timoLeft(0, 5) },
        { translateY: TIMO.top },
        { scale: TIMO.width / BOX.width },
      ]}
    >
      <StandingTimo />
    </Group>
    <Group transform={FRIEND_PLACE}>
      <RobotFriend world={WORLDS[0]} parts={partsOf(WORLDS[0])} awake />
    </Group>
  </Group>
);

/** He does not move here. A letter on his chest would be too small to read. */
function StandingTimo() {
  const pose = useSharedValue(POSES.idle);
  const gaze = useSharedValue(GAZES.idle);
  const turn = useSharedValue(0);
  const blinking = useSharedValue(false);
  return <Robot {...{ pose, gaze, turn, blinking }} letter="" font={null} />;
}
