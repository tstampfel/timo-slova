import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { voiceLines } from '../../content/voice-lines';
import { glowingPlace, isLastPuzzle } from '../engine/jigsaw';
import { Timo } from '../timo/Timo';
import type { Mood } from '../types';
import { AgainButton } from '../ui/AgainButton';
import { BubbleText } from '../ui/BubbleText';
import { Hills } from '../ui/Hills';
import { HOUSE, Icon } from '../ui/Icon';
import { LOUDSPEAKER } from '../ui/ListenButton';
import { NextButton } from '../ui/NextButton';
import { BOARD_COLOR } from './JigsawDrawings';
import { CARD, PIECES } from './layout';
import { Puzzle } from './Puzzle';
import { type NewGame, usePuzzling } from './usePuzzling';

// Sizes and colours from docs/design/Slagalica.dc.html, on its 1280 x 800 screen.

type Props = {
  newGame: NewGame;
  onFinished: (last: boolean) => void; // a puzzle is finished; keep it stable
  onHome: () => void;
};

/** The game "Slagalica": see docs/ARCHITECTURE.md. */
export function JigsawScreen({ newGame, onFinished, onHome }: Props) {
  const puzzling = usePuzzling(newGame);
  const { game, round, done, open, asked, ready, take, letGo, repeat, next, again } = puzzling;
  const last = isLastPuzzle(game);
  useEffect(() => {
    if (done) onFinished(last);
  }, [done, last, round, onFinished]);

  const missed = game.say[0] === 'help-shape';
  const mood: Mood = done ? 'cheer' : missed ? 'encourage' : asked ? 'think' : 'show';
  const bubble = done ? round.line : missed ? 'help-shape' : 'jigsaw';
  return (
    <View style={styles.screen}>
      <Hills />
      <Text accessibilityRole="header" style={styles.title}>
        Slagalica
      </Text>
      <View style={styles.bubble}>
        <BubbleText style={styles.bubbleText} text={voiceLines[bubble].text} />
      </View>
      <View style={styles.timo} pointerEvents="none">
        <Timo mood={mood} letter={done ? round.letter.id : '?'} />
      </View>
      <View style={styles.card} />

      {/* New for every puzzle, so a hand that rests on the tablet takes nothing in the next one. */}
      <Puzzle
        key={round.letter.id + game.at}
        round={round}
        open={open}
        done={done}
        touched={game.touched}
        glowing={glowingPlace(game)}
        onTake={take}
        onLetGo={letGo}
      />

      {asked && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Poslušaj opet"
          onPress={repeat}
          style={styles.listen}
        >
          <Icon paths={LOUDSPEAKER} size={56} color="#FFFFFF" />
        </Pressable>
      )}
      {ready && (
        <View style={styles.next} pointerEvents="box-none">
          {last ? <AgainButton onPress={again} /> : <NextButton onPress={next} />}
        </View>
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
    top: 176,
    width: 340,
    paddingVertical: 16,
    paddingHorizontal: 22,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
  },
  bubbleText: { ...text, fontSize: 34, lineHeight: 40, textAlign: 'center' },
  // His raised claws reach past this box, so nothing here may clip.
  timo: { position: 'absolute', left: 56, top: 330, width: 240 },
  card: { position: 'absolute', ...CARD, borderRadius: 36, backgroundColor: BOARD_COLOR },
  listen: {
    position: 'absolute',
    left: 280,
    top: 560,
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#12304A',
  },
  // Where the loose pieces were.
  next: { position: 'absolute', ...PIECES, alignItems: 'center', justifyContent: 'center' },
});
