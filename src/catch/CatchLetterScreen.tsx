import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { voiceLines } from '../../content/voice-lines';
import { Confetti } from '../confetti/Confetti';
import { allPopped, type CatchRound, glows, isOver, isRoundDone } from '../engine/catchLetter';
import { Timo } from '../timo/Timo';
import type { Mood } from '../types';
import { Hills } from '../ui/Hills';
import { HOUSE, Icon } from '../ui/Icon';
import { LOUDSPEAKER } from '../ui/ListenButton';
import { useLeaving } from '../ui/useLeaving';
import { Balloon } from './Balloon';
import { BURSTS, PLACES } from './layout';
import { useCatching } from './useCatching';

// Sizes and colours from docs/design/UloviSlovo.dc.html, on its 1280 x 800 screen.

type Props = {
  newGame: () => CatchRound[]; // other rounds for each game
  onDone: () => void; // the last round is over; keep it stable
  onHome: () => void;
};

/** The game "Ulovi slovo!": see docs/ARCHITECTURE.md. */
export function CatchLetterScreen({ newGame, onDone, onHome }: Props) {
  const { game, open, ready, tap, repeat, again } = useCatching(newGame);
  const { rounds, at, popped, tapped, say } = game;
  const { leaving, go } = useLeaving();
  const done = isRoundDone(game);
  const over = isOver(game);
  useEffect(() => {
    if (over) onDone();
  }, [over, onDone]);

  const mood: Mood = done ? 'cheer' : !open ? 'show' : game.misses > 0 ? 'encourage' : 'think';
  return (
    <View style={styles.screen}>
      <Hills />
      {/* Also of the rounds before: each plays to its end and then takes itself away. */}
      {allPopped(game).map(({ round, balloon }) => (
        <Confetti key={`${round} ${balloon}`} size="small" {...BURSTS[balloon]} hidden={leaving} />
      ))}
      <Text accessibilityRole="header" style={styles.title}>
        Ulovi slovo!
      </Text>
      <View style={styles.rounds}>
        {rounds.map(({ letter }, i) => (
          <View key={letter.id} style={[styles.round, i <= at && styles.reached]} />
        ))}
      </View>
      <View style={styles.bubble}>
        <Text style={styles.bubbleText}>{voiceLines[done ? 'bravo' : 'catch-letter'].text}</Text>
      </View>
      <View style={styles.timo} pointerEvents="none">
        {/* Not the letter on his chest: that is the answer. */}
        <Timo mood={mood} letter="?" />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Poslušaj opet"
        onPress={repeat}
        style={styles.listen}
      >
        <Icon paths={LOUDSPEAKER} size={56} color="#FFFFFF" />
      </Pressable>

      {ready ? (
        <Pressable accessibilityRole="button" onPress={again} style={styles.again}>
          <Icon paths={AGAIN} size={48} color="#FFFFFF" />
          <Text style={styles.againText}>Još jednom</Text>
        </Pressable>
      ) : (
        PLACES.map((place, i) =>
          popped.includes(i) ? null : (
            <Balloon
              key={place.color}
              letter={rounds[at].balloons[i].id}
              place={place}
              glows={!done && glows(game, i)}
              wobble={tapped === i ? say : undefined}
              onTap={() => tap(i)}
            />
          ),
        )
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Natrag"
        onPress={go(onHome)}
        style={styles.home}
      >
        <Icon paths={[HOUSE]} size={38} color="#12304A" />
      </Pressable>
    </View>
  );
}

const AGAIN = ['M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8', 'M21 3v5h-5'];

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
  rounds: { position: 'absolute', left: 1020, top: 32, flexDirection: 'row', gap: 16 },
  round: { width: 60, height: 60, borderRadius: 30, borderWidth: 5, borderColor: '#12304A' },
  reached: { backgroundColor: '#F0563F' },
  bubble: {
    position: 'absolute',
    left: 40,
    top: 190,
    width: 350,
    paddingVertical: 16,
    paddingHorizontal: 22,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
  },
  bubbleText: { ...text, fontSize: 34, lineHeight: 44, textAlign: 'center' },
  // His raised claws reach past this box, so nothing here may clip.
  timo: { position: 'absolute', left: 56, top: 330, width: 260 },
  listen: {
    position: 'absolute',
    left: 330,
    top: 560,
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#12304A',
  },
  again: {
    position: 'absolute',
    left: 640,
    top: 330,
    width: 370,
    height: 120,
    borderRadius: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
    backgroundColor: '#F0563F',
  },
  againText: { ...text, fontSize: 44, lineHeight: 56, color: '#FFFFFF' },
});
