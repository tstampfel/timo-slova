import { Group, Path } from '@shopify/react-native-skia';

import { WORLDS } from '../map/lettersMap';
import { partsOf } from '../robot/parts';
import { RobotFriend } from '../robot/RobotFriend';
import { StillCanvas } from '../ui/StillCanvas';
import { FRIEND_PLACE, plankPath, River } from './BridgeDrawings';

const PICTURE = { width: 320, height: 150 };
const SCALE = 0.33;

/** "Most za Timu" on the page "Igre": the robot friend behind the bridge. */
export const BridgePicture = () => (
  <StillCanvas style={PICTURE} pointerEvents="none">
    <Group transform={[{ scale: SCALE }, { translateX: -310 }, { translateY: -200 }]}>
      <River planks={0} />
      {[0, 1, 2, 3, 4].map((plank) => (
        <Group key={plank}>
          <Path path={plankPath(plank)} color="#C98A4B" />
          <Path path={plankPath(plank)} color="#34495A" style="stroke" strokeWidth={8} />
        </Group>
      ))}
      <Group transform={FRIEND_PLACE}>
        <RobotFriend world={WORLDS[0]} parts={partsOf(WORLDS[0])} awake />
      </Group>
    </Group>
  </StillCanvas>
);
