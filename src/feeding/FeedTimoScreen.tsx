import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { voiceLines } from '../../content/voice-lines';
import {
  circlesFull,
  cogsInBox,
  type FeedGame,
  glowingCogs,
  isLastFed,
  mayFinish,
  showsCircles,
} from '../engine/feedTimo';
import { SparkBurst } from '../reward/SparkBurst';
import { Timo } from '../timo/Timo';
import { AgainButton } from '../ui/AgainButton';
import { BubbleText } from '../ui/BubbleText';
import { HOUSE, Icon } from '../ui/Icon';
import { Pop } from '../ui/Pop';
import { CogBox, Cogs } from './Cogs';
import { BRASS, BUBBLE, BUTTON, CIRCLE, circlePlaces, MOUTH, NUMBER, TIMO } from './layout';
import { useFeedingTimo } from './useFeedingTimo';

// Colours from docs/design/NahraniTimu.dc.html, places from layout.ts.

type Props = {
  newGame: () => FeedGame; // other rounds for each game
  onRight: () => void; // a round without a miss; keep it stable
  onDone: () => void; // the last round is over; keep it stable
  onHome: () => void;
};

/** The game "Nahrani Timu": see docs/ARCHITECTURE.md. */
export function FeedTimoScreen({ newGame, onRight, onDone, onHome }: Props) {
  const { game, ready, tap, finish, again } = useFeedingTimo(newGame);
  const { rounds, at, given, misses, stage, lit } = game;
  const round = rounds[at];
  const { value } = round;
  const count = cogsInBox(round);
  const fed = stage === 'fed';
  const right = fed && misses === 0;
  useEffect(() => {
    if (right) onRight();
  }, [right, round, onRight]);
  const over = isLastFed(game);
  useEffect(() => {
    if (over) onDone();
  }, [over, onDone]);

  const full = circlesFull(game);
  return (
    <View style={styles.screen}>
      <View style={styles.floor} />
      <Text accessibilityRole="header" style={styles.title}>
        Nahrani Timu
      </Text>
      <View style={styles.bubble}>
        <BubbleText style={styles.bubbleText} text={voiceLines[bubbleLine(game)].text} />
      </View>
      <View style={styles.timo} pointerEvents="none">
        {/* With "show" his mouth is open. */}
        <Timo mood={fed || stage === 'laugh' ? 'cheer' : 'show'} letter="?" />
      </View>

      <View style={[styles.number, (fed || lit === value) && styles.lit]}>
        <Text style={styles.numberText}>{value}</Text>
      </View>
      {showsCircles(game) &&
        circlePlaces(value).map((place, i) => (
          <View key={i} style={[styles.circle, place, i < full && styles.full]} />
        ))}
      {mayFinish(game) && (
        <Pop style={styles.finish}>
          <Pressable accessibilityRole="button" onPress={finish} style={styles.finishButton}>
            <Text style={styles.finishText}>Gotovo</Text>
          </Pressable>
        </Pop>
      )}
      {ready && (
        <View style={styles.again}>
          <AgainButton onPress={again} />
        </View>
      )}

      {/* Another round, also the first one of a new game, has another place: new cogs. */}
      <CogBox key={`box ${at}`} count={count} onTap={tap} />
      <Cogs key={`cogs ${at}`} count={count} given={given} glowing={glowingCogs(game)} />
      {fed && !ready && <SparkBurst from={MOUTH} />}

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

/** The voice line that the bubble shows. While he counts the cogs he only says the numbers. */
function bubbleLine({ rounds, at, stage, say }: FeedGame): string {
  if (stage === 'fed') return say[0];
  if (stage !== 'give') return 'feed-too-many';
  return say[0].startsWith('number-') ? `feed-${rounds[at].value}` : say[0];
}

const text = { fontFamily: 'Baloo2_700Bold', color: '#12304A' };

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#DCEBF3' },
  floor: {
    position: 'absolute',
    top: 640,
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
    ...BUBBLE,
    paddingVertical: 16,
    paddingHorizontal: 22,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
  },
  bubbleText: { ...text, fontSize: 34, lineHeight: 40, textAlign: 'center' },
  // His raised claws reach past this box, so nothing here may clip.
  timo: { position: 'absolute', ...TIMO },
  number: {
    position: 'absolute',
    ...NUMBER,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  lit: { backgroundColor: '#FFC533' },
  numberText: { ...text, fontSize: 170, lineHeight: 224 },
  circle: {
    position: 'absolute',
    width: CIRCLE,
    height: CIRCLE,
    borderRadius: CIRCLE / 2,
    borderWidth: 5,
    borderColor: '#34495A',
    backgroundColor: '#FFFFFF',
  },
  full: { backgroundColor: BRASS },
  finish: { position: 'absolute', ...BUTTON },
  finishButton: {
    flex: 1,
    borderRadius: 60,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1F8A6D',
  },
  finishText: { ...text, fontSize: 46, lineHeight: 60, color: '#FFFFFF' },
  again: { position: 'absolute', left: BUTTON.left + 72, top: BUTTON.top + 12 },
});
