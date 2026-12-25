import { Canvas, Group, type SkSize } from '@shopify/react-native-skia';
import { StyleSheet } from 'react-native';
import { useDerivedValue, useSharedValue } from 'react-native-reanimated';

import { useClock } from '../ui/useClock';
import { SceneDrawing } from './SceneDrawing';
import { SCENE } from './scenes';

type Props = { word: string; finished: boolean; still?: boolean };

/**
 * What a word brings to life: pale and still, and when the word is finished in colour and moving,
 * or in colour and `still`. Fills the width of its parent.
 */
export function WordScene({ word, finished, still = false }: Props) {
  const { ms } = useClock(finished && !still);
  const size = useSharedValue<SkSize>({ width: 0, height: 0 });
  const fit = useDerivedValue(() => [{ scale: size.get().width / SCENE.width }]);
  return (
    <Canvas style={styles.scene} onSize={size} pointerEvents="none">
      <Group transform={fit}>
        <SceneDrawing word={word} finished={finished} ms={ms} />
      </Group>
    </Canvas>
  );
}

const styles = StyleSheet.create({
  scene: { width: '100%', aspectRatio: SCENE.width / SCENE.height },
});
