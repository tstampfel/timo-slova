import { Group, Paint } from '@shopify/react-native-skia';
import type { SharedValue } from 'react-native-reanimated';

import { RewardPicture } from '../reward/RewardDrawings';
import { SCENE, scenes } from './scenes';

const PALE = 0.3;
const NO_LETTER = { x: 0, y: 0, ...SCENE };

type Props = { word: string; finished: boolean; ms: SharedValue<number> };

/** The scene of a word in the box of SCENE. Without `finished` it is pale; keep `ms` at 0 then. */
export function SceneDrawing({ word, finished, ms }: Props) {
  // A reward picture without ink. `still` only means that it does not grow; its parts move with `ms`.
  const picture = { letter: NO_LETTER, behind: scenes[word] };
  const drawing = <RewardPicture picture={picture} strokes={[]} ink={[]} ms={ms} still />;
  if (finished) return drawing;
  // As one layer, or every overlap would show through.
  return <Group layer={<Paint opacity={PALE} />}>{drawing}</Group>;
}
