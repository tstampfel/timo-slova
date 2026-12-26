import { Canvas, Group } from '@shopify/react-native-skia';
import { useSharedValue } from 'react-native-reanimated';

import { letters } from '../../content/letters';
import { cutPicture, SIZES } from '../engine/jigsaw';
import { PICTURE } from '../reward/pictures';
import { PieceDrawing } from './JigsawDrawings';

const PIECES = cutPicture(SIZES[0]);
const KITE = letters.find(({ id }) => id === 'Z')!;
const SIZE = { width: 220, height: 176 };
const SCALE = 0.46;
const LOOSE = { x: 26, y: -10, angle: 0.12 }; // the second piece lies a little beside its place

/** The picture of "Slagalica" on its card: see docs/design/Igre.dc.html. */
export function JigsawPicture() {
  return (
    <Canvas style={SIZE} pointerEvents="none">
      <JigsawCardDrawing />
    </Canvas>
  );
}

export function JigsawCardDrawing() {
  const lifted = useSharedValue(0);
  const left = (SIZE.width / SCALE - PICTURE.width - LOOSE.x) / 2;
  const top = (SIZE.height / SCALE - PICTURE.height) / 2 + 8;
  return (
    <Group transform={[{ scale: SCALE }, { translateX: left }, { translateY: top }]}>
      {PIECES.map((piece, i) => (
        <Group
          key={i}
          origin={piece.middle}
          transform={
            i === 1
              ? [{ translateX: LOOSE.x }, { translateY: LOOSE.y }, { rotate: LOOSE.angle }]
              : []
          }
        >
          <PieceDrawing piece={piece} letter={KITE} lifted={lifted} />
        </Group>
      ))}
    </Group>
  );
}
