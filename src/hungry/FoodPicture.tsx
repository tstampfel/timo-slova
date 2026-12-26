import { Canvas, Group } from '@shopify/react-native-skia';
import { useSharedValue } from 'react-native-reanimated';

import { letters } from '../../content/letters';
import { box, oval, type Part, PICTURE, pictures } from '../reward/pictures';
import { RewardPicture } from '../reward/RewardDrawings';
import { SCENE, scenes } from '../word/scenes';

const NO_LETTER = { x: 0, y: 0, width: 0, height: 0 };

// A reward picture is shown without its letter, which would tell the answer. Where the letter was
// a part of the thing, a plain shape is there, behind the rest of the picture.
const OUTLINE = '#34495A';
const line = (path: string, width: number, stroke = OUTLINE): Part => ({ path, stroke, width });
const IN_PLACE_OF_LETTER: Record<string, Part[]> = {
  IGLU: [line('M190 36 V192', 10)], // the pole of the flag
  TORTA: [
    line('M180 46 V84', 22), // around the white candle
    { path: 'M150 200 H210 L236 284 H124 Z', fill: '#C3D0D8', stroke: OUTLINE, width: 6 }, // the stand
    { path: box(64, 182, 232, 20, 10), fill: '#C3D0D8', stroke: OUTLINE, width: 6 },
  ],
  OKO: [line(oval(180, 186, 112, 130), 10)], // around the white of the eye
  JABUKA: [line('M180 116 Q182 82 206 62', 12, '#8A5A12')], // the stalk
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
