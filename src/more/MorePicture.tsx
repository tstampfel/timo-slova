import { Circle, Group } from '@shopify/react-native-skia';
import { StyleSheet } from 'react-native';

import { partsOf } from '../robot/parts';
import { RobotFriend } from '../robot/RobotFriend';
import { StillCanvas } from '../ui/StillCanvas';
import { COLORS, FRIENDS } from './Friend';

// Two robots, and their balls between them: five and two.
const SIDES: { side: 'left' | 'right'; x: number; balls: number; columns: number[] }[] = [
  { side: 'left', x: 60, balls: 5, columns: [132, 163] },
  { side: 'right', x: 278, balls: 2, columns: [205] },
];

/** "Tko ima više?" on the page "Igre". */
export const MorePicture = () => (
  <StillCanvas style={styles.picture} pointerEvents="none">
    {SIDES.map(({ side, x, balls, columns }) => (
      <Group key={side}>
        <Group transform={[{ translateX: x }, { translateY: 98 }, { scale: 0.41 }]}>
          <RobotFriend world={FRIENDS[side]} parts={partsOf(FRIENDS[side])} awake />
        </Group>
        {Array.from({ length: balls }, (_, ball) => {
          const at = {
            cx: columns[ball % columns.length],
            cy: 148 - Math.floor(ball / columns.length) * 31,
          };
          return (
            <Group key={ball}>
              <Circle {...at} r={14} color={COLORS[side]} />
              <Circle {...at} r={14} color="#34495A" style="stroke" strokeWidth={3} />
            </Group>
          );
        })}
      </Group>
    ))}
  </StillCanvas>
);

const styles = StyleSheet.create({ picture: { width: 340, height: 180 } });
