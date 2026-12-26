import type { Href } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { voiceLines } from '../../content/voice-lines';
import { GamePicture } from '../games/GameCard';
import type { Section } from '../games/games';
import { Icon } from '../ui/Icon';
import { Pop } from '../ui/Pop';
import { GAMES_BUTTON, GAMES_PEAK, OFFER, OFFER_PEAK, OFFER_PLACES } from './layout';
import type { GameOffer } from './useGameOffer';

// Lines on a 24 x 24 grid: the body, the cross and two buttons.
const CONTROLLER = [
  'M7.5 7h9a5 5 0 0 1 5 5.5c0 3-.9 4.9-2.7 4.9-1.5 0-2.3-1.2-3.3-2.4h-7c-1 1.2-1.8 2.4-3.3 2.4-1.8 0-2.7-1.9-2.7-4.9a5 5 0 0 1 5-5.5z',
  'M8 9.5v3M6.5 11h3',
  'M15 11.8h.01M17.5 10.2h.01',
];

const PAGES = { letters: '/letter-games', numbers: '/number-games' } as const;

type Props = { section: Section; games: GameOffer; onOpen: (href: Href) => void };

/** The button "Igre" of a map, with the first open game, and the game that Timo offers. */
export function MapGames({ section, games, onOpen }: Props) {
  const { anyOpen, offered: offer } = games;
  if (!anyOpen) return null;
  return (
    <>
      <GamesButton bounces={!!offer} onOpen={() => onOpen(PAGES[section])} />
      {offer && (
        <Pop peak={OFFER_PEAK} style={[styles.offerPlace, OFFER_PLACES[section]]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${voiceLines['offer-game'].text} ${offer.name}`}
            onPress={() => onOpen(offer.href)}
            style={({ pressed }) => [styles.offer, pressed && styles.pressed]}
          >
            <GamePicture game={offer} scale={188 / 340} />
            <Text style={styles.offerText}>{voiceLines['offer-game'].text}</Text>
          </Pressable>
        </Pop>
      )}
    </>
  );
}

function GamesButton({ bounces, onOpen }: { bounces: boolean; onOpen: () => void }) {
  const scale = useSharedValue(1);
  const bounce = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  useEffect(() => {
    if (!bounces) return;
    const once = withSequence(
      withTiming(GAMES_PEAK, { duration: 200 }),
      withTiming(1, { duration: 200 }),
    );
    scale.set(withRepeat(once, 3));
  }, [scale, bounces]);
  return (
    <Animated.View style={[styles.buttonPlace, bounce]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Igre"
        onPress={onOpen}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      >
        <Icon paths={CONTROLLER} size={64} color="#F0563F" />
        <Text style={styles.name}>Igre</Text>
      </Pressable>
    </Animated.View>
  );
}

const text = { fontFamily: 'Baloo2_700Bold', color: '#12304A' };

const styles = StyleSheet.create({
  buttonPlace: { position: 'absolute', left: GAMES_BUTTON.left, top: GAMES_BUTTON.top },
  button: {
    width: GAMES_BUTTON.width,
    height: GAMES_BUTTON.height,
    borderRadius: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    backgroundColor: '#FFFFFF',
  },
  name: { ...text, fontSize: 40, lineHeight: 52 },
  offerPlace: { position: 'absolute' },
  offer: {
    ...OFFER,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
  },
  offerText: { ...text, fontSize: 24, lineHeight: 30 },
  pressed: { transform: [{ scale: 0.96 }] },
});
