import { Canvas, Group, Path } from '@shopify/react-native-skia';

export const HOUSE = 'M4 11 12 4l8 7v9h-5v-6H9v6H4z';
export const ARROW = 'M5 12h14M13 6l6 6-6 6';

/** Lines on a 24 x 24 grid. */
export function Icon({ paths, size, color }: { paths: string[]; size: number; color: string }) {
  return (
    <Canvas style={{ width: size, height: size }} pointerEvents="none">
      <Group transform={[{ scale: size / 24 }]}>
        {paths.map((path) => (
          <Path
            key={path}
            path={path}
            color={color}
            style="stroke"
            strokeWidth={2.6}
            strokeCap="round"
            strokeJoin="round"
          />
        ))}
      </Group>
    </Canvas>
  );
}
