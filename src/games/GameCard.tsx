import { Group, Path } from '@shopify/react-native-skia';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { STAR } from '../map/WordStar';
import { Pop } from '../ui/Pop';
import { StillCanvas } from '../ui/StillCanvas';
import type { Game, OpenGame } from './games';

const STAR_SIZE = 72;

/** A game on the page "Igre". A new one pops in with a star. */
export function GameCard({ game, onOpen }: { game: OpenGame; onOpen: () => void }) {
  const card = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={game.name}
      onPress={onOpen}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <GamePicture game={game} />
      <Text style={styles.name}>{game.name}</Text>
      {game.isNew && (
        <View accessible accessibilityLabel="Nova igra" style={styles.star} pointerEvents="none">
          <StillCanvas style={styles.starDrawing}>
            <Group transform={[{ scale: STAR_SIZE / 24 }]}>
              <Path path={STAR} color="#FFC533" />
              <Path
                path={STAR}
                color="#12304A"
                style="stroke"
                strokeWidth={1.2}
                strokeJoin="round"
              />
            </Group>
          </StillCanvas>
        </View>
      )}
    </Pressable>
  );
  return game.isNew ? <Pop>{card}</Pop> : card;
}

/** The picture of a game on its pale ground, 340 x 180, or smaller with `scale`. */
export function GamePicture({ game: { Picture }, scale = 1 }: { game: Game; scale?: number }) {
  return (
    <View style={{ width: PICTURE.width * scale, height: PICTURE.height * scale }}>
      <View style={[styles.picture, { transform: [{ scale }] }]}>
        <Picture />
      </View>
    </View>
  );
}

const PICTURE = { width: 340, height: 180 };

const styles = StyleSheet.create({
  card: {
    width: 374,
    height: 272,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
  },
  pressed: { transform: [{ scale: 0.96 }] },
  picture: {
    ...PICTURE,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EAF3EC',
    transformOrigin: 'top left',
  },
  name: { fontFamily: 'Baloo2_700Bold', fontSize: 34, lineHeight: 41, color: '#12304A' },
  star: { position: 'absolute', right: -14, top: -18 },
  starDrawing: { width: STAR_SIZE, height: STAR_SIZE },
});
