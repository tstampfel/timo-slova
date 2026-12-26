import { Group } from '@shopify/react-native-skia';
import { StyleSheet, View } from 'react-native';

import { WORLDS } from '../map/lettersMap';
import { partsOf } from '../robot/parts';
import { RobotFriend } from '../robot/RobotFriend';
import { StillCanvas } from '../ui/StillCanvas';
import { FoodPicture } from './FoodPicture';
import { HungryEyes, OpenMouth } from './HungryRobot';

/** "Gladni robot" on the page "Igre". */
export const HungryPicture = () => (
  <View style={styles.row}>
    <StillCanvas style={styles.robot} pointerEvents="none">
      <Group transform={[{ translateX: 62 }, { translateY: 94 }, { scale: 0.43 }]}>
        <RobotFriend world={WORLDS[0]} parts={partsOf(WORLDS[0])} awake />
        <HungryEyes />
        <OpenMouth />
      </Group>
    </StillCanvas>
    <FoodPicture word="JABUKA" width={110} height={100} />
  </View>
);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 24 },
  robot: { width: 124, height: 168 },
});
