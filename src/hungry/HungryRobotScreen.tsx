import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { voiceLines } from '../../content/voice-lines';
import { glowsFor, type HungryRound, isFed, isGameOver } from '../engine/hungryRobot';
import type { World } from '../map/lettersMap';
import { Timo } from '../timo/Timo';
import type { Mood } from '../types';
import { AgainButton } from '../ui/AgainButton';
import { BubbleText } from '../ui/BubbleText';
import { HOUSE, Icon } from '../ui/Icon';
import { LOUDSPEAKER } from '../ui/ListenButton';
import { FoodCard } from './FoodCard';
import { HungryRobot } from './HungryRobot';
import { PLACES } from './layout';
import { useFeeding } from './useFeeding';

// Sizes and colours from docs/design/GladniRobot.dc.html, on its 1280 x 800 screen.

type Props = {
  world: World; // of the robot friend
  newGame: () => HungryRound[]; // other rounds for each game
  onDone: () => void; // the last round is over; keep it stable
  onHome: () => void;
};

/** The game "Gladni robot": see docs/ARCHITECTURE.md. */
export function HungryRobotScreen({ world, newGame, onDone, onHome }: Props) {
  const { game, open, ready, eating, missed, tap, repeat, again } = useFeeding(newGame);
  const { letter, foods } = game.rounds[game.at];
  const fed = isFed(game);
  const over = isGameOver(game);
  useEffect(() => {
    if (over) onDone();
  }, [over, onDone]);

  const mood: Mood = fed ? 'cheer' : !open ? 'show' : game.misses > 0 ? 'encourage' : 'think';
  const question = `${voiceLines.hungry.text} „${voiceLines[letter.sound].text}”?`;
  const bubble =
    eating || ready
      ? voiceLines['hungry-yum'].text
      : missed
        ? voiceLines['help-shape'].text
        : question;
  return (
    <View style={styles.screen}>
      <View style={styles.floor} />
      <Text accessibilityRole="header" style={styles.title}>
        Gladni robot
      </Text>
      <View style={styles.bubble}>
        <BubbleText style={styles.bubbleText} text={bubble} />
      </View>
      <View style={styles.timo} pointerEvents="none">
        {/* Not a letter on his chest: the robot holds the one that counts. */}
        <Timo mood={mood} letter="?" />
      </View>
      <HungryRobot world={world} letter={letter.id} eating={eating} full={ready} />
      {open && !fed && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Poslušaj opet"
          onPress={repeat}
          style={styles.listen}
        >
          <Icon paths={LOUDSPEAKER} size={56} color="#FFFFFF" />
        </Pressable>
      )}

      {ready ? (
        <View style={styles.again}>
          <AgainButton onPress={again} />
        </View>
      ) : (
        foods.map(({ word }, i) => (
          <FoodCard
            key={`${game.at} ${word}`}
            word={word}
            place={PLACES[i]}
            glows={glowsFor(game, i)}
            eaten={eating && game.tapped === i}
            shake={missed && game.tapped === i ? game.say : undefined}
            onTap={() => tap(i)}
          />
        ))
      )}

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
  screen: { flex: 1, backgroundColor: '#DCEBF3' },
  floor: {
    position: 'absolute',
    top: 700,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#C98A4B',
  },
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
    left: 32,
    top: 176,
    width: 440,
    paddingVertical: 16,
    paddingHorizontal: 22,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
  },
  bubbleText: { ...text, fontSize: 34, lineHeight: 40, textAlign: 'center' },
  // His raised claws reach past this box, so nothing here may clip.
  timo: { position: 'absolute', left: 48, top: 380, width: 240 },
  listen: {
    position: 'absolute',
    left: 1130,
    top: 144,
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#12304A',
  },
  again: { position: 'absolute', left: 737, top: 511 }, // where the middle picture was
});
