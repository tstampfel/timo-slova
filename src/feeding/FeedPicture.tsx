import { Group } from '@shopify/react-native-skia';
import { useSharedValue } from 'react-native-reanimated';

import { Cog } from '../count/Cog';
import { GAZES, POSES } from '../timo/poses';
import { Robot } from '../timo/Robot';
import { StillCanvas } from '../ui/StillCanvas';
import { BRASS } from './layout';

export const PICTURE = { width: 330, height: 164 };
const COGS = [
  { x: 254, y: 136, scale: 0.46 },
  { x: 296, y: 90, scale: 0.6 },
  { x: 268, y: 32, scale: 0.7 },
];
const HUNGRY = { ...POSES.idle, mouth: POSES.cheer.mouth }; // the arms hang below the picture

/** "Nahrani Timu" on the page "Igre": his head with an open mouth, and cogs on their way to it. */
export const FeedPicture = () => (
  <StillCanvas style={PICTURE} pointerEvents="none">
    <FeedDrawing />
  </StillCanvas>
);

export function FeedDrawing() {
  const pose = useSharedValue(HUNGRY);
  const gaze = useSharedValue(GAZES.watch);
  const turn = useSharedValue(0);
  const blinking = useSharedValue(false);
  return (
    <>
      <Robot {...{ pose, gaze, turn, blinking }} letter="" font={null} />
      {COGS.map(({ x, y, scale }) => (
        <Group key={x} transform={[{ translateX: x }, { translateY: y }, { scale }]}>
          <Cog color={BRASS} />
        </Group>
      ))}
    </>
  );
}
