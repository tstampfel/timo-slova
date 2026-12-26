import { Canvas, Group } from '@shopify/react-native-skia';
import { useSharedValue } from 'react-native-reanimated';

import { letters } from '../../content/letters';
import { type Part, PICTURE, pictures } from '../reward/pictures';
import { RewardPicture } from '../reward/RewardDrawings';
import { SCENE, scenes } from '../word/scenes';

const NO_LETTER = { x: 0, y: 0, width: 0, height: 0 };

// A reward picture is shown without its letter, which would tell the answer. Where the letter was
// a part of the thing, a plain line is there.
const line = (path: string, width: number): Part => ({ path, stroke: '#34495A', width });
const IN_PLACE_OF_LETTER: Record<string, Part[]> = {
  IGLU: [line('M190 36 V192', 10)], // the pole of the flag
  BROD: [line('M134 8 V240', 10)], // the mast
  LJULJAČKA: [line('M104 36 V272 M256 36 V272', 7)], // the ropes
};

function drawingOf(word: string): { size: typeof SCENE; behind: Part[]; inFront?: Part[] } {
  if (scenes[word]) return { size: SCENE, behind: scenes[word] };
  const { behind, inFront } = pictures[letters.find(({ words }) => words[0] === word)!.id];
  return { size: PICTURE, behind: [...(IN_PLACE_OF_LETTER[word] ?? []), ...behind], inFront };
}

type Props = { word: string; width: number; height: number };

/** The picture of a word, standing still, as large as it fits. */
export function FoodPicture({ word, width, height }: Props) {
  const ms = useSharedValue(0);
  const { size, behind, inFront } = drawingOf(word);
  const scale = Math.min(width / size.width, height / size.height);
  const canvas = { width: size.width * scale, height: size.height * scale };
  return (
    <Canvas style={canvas} pointerEvents="none">
      <Group transform={[{ scale }]}>
        <RewardPicture
          picture={{ letter: NO_LETTER, behind, inFront }}
          strokes={[]}
          ink={[]}
          ms={ms}
          still
        />
      </Group>
    </Canvas>
  );
}
