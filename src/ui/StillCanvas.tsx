import { Canvas, type CanvasProps, type CanvasRef } from '@shopify/react-native-skia';
import { useEffect, useRef } from 'react';

const SETTLED_MS = 100;

/**
 * A canvas for a drawing without shared values. Skia 2.14 can lose such a drawing on Android: when
 * it arrives while the new view makes its first, empty frame, RNSkView::redraw() takes back the
 * request to show it, and the canvas stays empty until the next render. So this asks once more.
 */
export function StillCanvas(props: Omit<CanvasProps, 'ref'>) {
  const canvas = useRef<CanvasRef>(null);
  useEffect(() => {
    const again = setTimeout(() => canvas.current?.redraw(), SETTLED_MS);
    return () => clearTimeout(again);
  }, []);
  return <Canvas ref={canvas} {...props} />;
}
