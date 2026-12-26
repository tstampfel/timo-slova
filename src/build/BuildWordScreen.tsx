import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { letters } from '../../content/letters';
import { voiceLines } from '../../content/voice-lines';
import { buildQuestion, glowsNow, isBuilt, isLastBuilt, isPlaced } from '../engine/buildWord';
import { Timo } from '../timo/Timo';
import type { Mood } from '../types';
import { BubbleText } from '../ui/BubbleText';
import { Hills } from '../ui/Hills';
import { HOUSE, Icon } from '../ui/Icon';
import { LOUDSPEAKER } from '../ui/ListenButton';
import { WordDone } from '../word/WordDone';
import { WordScene } from '../word/WordScene';
import { BuildCard, modelInk } from './BuildCard';
import { cardsOf, PLACES_TOP, placesOf, SCENE_BOX, SIZE, SPEAKER } from './layout';
import { type NewGame, useBuilding } from './useBuilding';

// Colours from docs/design/SloziRijec.dc.html, places from layout.ts.

type Props = {
  newGame: NewGame; // other words for each game
  onDone: () => void; // the last word is finished; keep it stable
  onHome: () => void;
};

/** The game "Složi riječ": see docs/ARCHITECTURE.md. */
export function BuildWordScreen({ newGame, onDone, onHome }: Props) {
  const { game, open, tap, repeat, next, again } = useBuilding(newGame);
  const { word, cards } = game.rounds[game.at];
  const last = isLastBuilt(game);
  useEffect(() => {
    if (last) onDone();
  }, [last, onDone]);

  if (game.sounding) {
    const ink = word.glyphs.map((id) => modelInk(letters.find((letter) => letter.id === id)!));
    return (
      <WordDone
        word={word}
        ink={ink}
        inGame
        onLeave={onHome}
        onNext={next}
        onNewGame={last ? again : undefined}
      />
    );
  }

  const { tapped, placed, misses, say } = game;
  const built = isBuilt(game);
  const missed = tapped !== undefined && !isPlaced(game, tapped);
  const mood: Mood = built ? 'cheer' : !open ? 'show' : misses > 0 ? 'encourage' : 'think';
  const places = placesOf(word.glyphs.length);
  const row = cardsOf(cards.length);
  return (
    <View style={styles.screen}>
      <Hills />
      <Text accessibilityRole="header" style={styles.title}>
        Složi riječ
      </Text>
      {!built && (
        <View style={styles.bubble}>
          <BubbleText
            style={styles.bubbleText}
            text={voiceLines[missed ? 'help-shape' : buildQuestion(game)].text}
          />
        </View>
      )}
      <View style={styles.timo} pointerEvents="none">
        {/* Not a letter on his chest: it could look like the answer. */}
        <Timo mood={mood} letter="?" />
      </View>
      <View style={styles.scene}>
        <WordScene word={word.id} finished still />
      </View>
      {open && !built && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Poslušaj opet"
          onPress={repeat}
          style={styles.listen}
        >
          <Icon paths={LOUDSPEAKER} size={56} color="#FFFFFF" />
        </Pressable>
      )}

      {places.map((left) => (
        <View key={left} style={[styles.place, { left }]} />
      ))}
      {cards.map((glyph, i) => (
        <BuildCard
          key={`${game.at} ${i}`}
          glyph={glyph}
          left={row[i]}
          place={places[placed.indexOf(i)]}
          glows={glowsNow(game, i)}
          shake={missed && tapped === i ? say : undefined}
          onTap={() => tap(i)}
        />
      ))}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Natrag na igre"
        onPress={onHome}
        style={styles.home}
      >
        <Icon paths={[HOUSE]} size={38} color="#12304A" />
      </Pressable>
    </View>
  );
}

const text = { fontFamily: 'Baloo2_700Bold', color: '#12304A' };

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#BFE4F2' },
  home: {
    position: 'absolute',
    left: 32,
    top: 24,
    width: 72,
    height: 72,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  title: { ...text, position: 'absolute', left: 132, top: 26, fontSize: 52, lineHeight: 66 },
  bubble: {
    position: 'absolute',
    left: 30,
    top: 190,
    width: 340,
    paddingVertical: 16,
    paddingHorizontal: 22,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
  },
  bubbleText: { ...text, fontSize: 34, lineHeight: 40, textAlign: 'center' },
  // His raised claws reach past this box, so nothing here may clip.
  timo: { position: 'absolute', left: 80, top: 380, width: 240 },
  scene: {
    position: 'absolute',
    ...SCENE_BOX,
    borderRadius: 32,
    overflow: 'hidden',
    backgroundColor: '#EAF3EC',
  },
  listen: {
    position: 'absolute',
    left: SPEAKER.left,
    top: SPEAKER.top,
    width: SPEAKER.size,
    height: SPEAKER.size,
    borderRadius: SPEAKER.size / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#12304A',
  },
  place: {
    position: 'absolute',
    top: PLACES_TOP,
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 4,
    borderWidth: 6,
    borderStyle: 'dashed',
    borderColor: '#4A6B80',
  },
});
