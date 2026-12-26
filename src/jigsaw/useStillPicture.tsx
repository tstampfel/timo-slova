import { drawAsPicture, type SkPicture } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';

import { PICTURE } from '../reward/pictures';
import type { Glyph } from '../types';
import { StillPicture } from './JigsawDrawings';

// With bounds Skia knows where each shape is, and skips those that are not on a piece.
const BOUNDS = { x: 0, y: 0, ...PICTURE };

/** StillPicture, recorded once. Missing for a moment at first: then the pieces draw it themselves. */
export function useStillPicture(letter: Glyph): SkPicture | undefined {
  const [picture, setPicture] = useState<SkPicture>();
  useEffect(() => {
    let isHere = true;
    drawAsPicture(<StillPicture letter={letter} />, BOUNDS).then(
      (recorded) => isHere && setPicture(recorded),
      () => {}, // the pieces go on drawing it themselves
    );
    return () => {
      isHere = false;
    };
  }, [letter]);
  return picture;
}
