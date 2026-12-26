import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { useMap } from '../map/useMap';
import type { Progress } from '../types';
import { Hills } from '../ui/Hills';
import { HomeButton } from '../ui/HomeButton';
import { usePages } from '../ui/usePages';
import { GameCard } from './GameCard';
import { openGames, type Section } from './games';

// Sizes and colours from docs/design/Igre.dc.html, on its 1280 x 800 screen.

const ON_PAGE = 6;

const PAGES = {
  letters: {
    title: 'Igre sa slovima',
    map: '/letters',
    toMap: 'Natrag na slova',
    toGames: (progress: Progress) => openGames('letters', progress),
  },
  numbers: {
    title: 'Igre s brojevima',
    map: '/numbers',
    toMap: 'Natrag na brojeve',
    toGames: (progress: Progress) => openGames('numbers', progress),
  },
} as const;

/** The page "Igre" of a map: one card for each open game. It stays open below the game. */
export function GamesScreen({ section }: { section: Section }) {
  const { title, map, toMap, toGames } = PAGES[section];
  const router = useRouter();
  const games = useMap(toGames) ?? [];
  const { shown, arrows, takesTap } = usePages(games, ON_PAGE);

  return (
    <View style={styles.screen}>
      <Hills />
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      <View style={styles.cards}>
        {shown.map((game) => (
          <GameCard
            key={game.id}
            game={game}
            onOpen={() => takesTap() && router.navigate(game.href)}
          />
        ))}
      </View>
      {arrows}
      <HomeButton to={map} label={toMap} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#BFE4F2' },
  title: {
    position: 'absolute',
    left: 132,
    top: 26,
    fontFamily: 'Baloo2_700Bold',
    fontSize: 52,
    lineHeight: 66,
    color: '#12304A',
  },
  cards: {
    position: 'absolute',
    left: 55,
    top: 128,
    width: 1170, // three cards
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 24,
    rowGap: 28,
  },
});
