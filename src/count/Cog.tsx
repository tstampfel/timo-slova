import { Circle, Path } from '@shopify/react-native-skia';

const COG =
  'M31.4 -6.4 L41.7 -4.7 L41.7 4.7 L31.4 6.4 L29.1 13.3 L36.5 20.7 L31.0 28.4 L21.6 23.6 L15.8 27.8 L17.4 38.2 L8.4 41.2 L3.6 31.8 L-3.6 31.8 L-8.4 41.2 L-17.4 38.2 L-15.8 27.8 L-21.6 23.6 L-31.0 28.4 L-36.5 20.7 L-29.1 13.3 L-31.4 6.4 L-41.7 4.7 L-41.7 -4.7 L-31.4 -6.4 L-29.1 -13.3 L-36.5 -20.7 L-31.0 -28.4 L-21.6 -23.6 L-15.8 -27.8 L-17.4 -38.2 L-8.4 -41.2 L-3.6 -31.8 L3.6 -31.8 L8.4 -41.2 L17.4 -38.2 L15.8 -27.8 L21.6 -23.6 L31.0 -28.4 L36.5 -20.7 L29.1 -13.3 Z';

/** A cog around 0, 0, about 83 wide. With `hole` the middle is open and shows that colour. */
export function Cog({ color = '#FFC533', hole }: { color?: string; hole?: string }) {
  return (
    <>
      <Path path={COG} color={color} />
      <Path path={COG} color="#12304A" style="stroke" strokeWidth={4} strokeJoin="round" />
      <Circle r={hole ? 15 : 10} color="#12304A" />
      {hole && <Circle r={11} color={hole} />}
    </>
  );
}
