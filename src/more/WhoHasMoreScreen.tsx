import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { voiceLines } from '../../content/voice-lines';
import {
  ABOUT_SAME,
  type Answer,
  answerOf,
  countedIn,
  isMoreWon,
  mayShorten,
  type MoreGame,
  moreQuestion,
  type MoreRound,
  offersSame,
  showsAnswer,
} from '../engine/whoHasMore';
import { Timo } from '../timo/Timo';
import type { Mood } from '../types';
import { AgainButton } from '../ui/AgainButton';
import { BubbleText } from '../ui/BubbleText';
import { Hills } from '../ui/Hills';
import { HOUSE, Icon } from '../ui/Icon';
import { LOUDSPEAKER } from '../ui/ListenButton';
import { Pop } from '../ui/Pop';
import { Choice } from './Choice';
import { COLORS, Friend } from './Friend';
import { AGAIN, BALL, ballsAt, BORDER, GROUP, LEFTS, NUMBER, SAME, SPEAKER } from './layout';
import { useComparing } from './useComparing';

// Colours from docs/design/TkoImaVise.dc.html, places from layout.ts.

type Props = {
  newGame: () => MoreRound[]; // other rounds for each game
  onDone: () => void; // the last round is won; keep it stable
  onHome: () => void;
};

const SIDES = ['left', 'right'] as const;
const LABELS = { left: 'Lijeva skupina', right: 'Desna skupina' };

/** The game "Tko ima više?": see docs/ARCHITECTURE.md. */
export function WhoHasMoreScreen({ newGame, onDone, onHome }: Props) {
  const { game, dispatch, saying } = useComparing(newGame);
  const { rounds, at, phase, open, misses, picked, say } = game;
  const round = rounds[at];
  const won = isMoreWon(game);
  useEffect(() => {
    if (won) onDone();
  }, [won, onDone]);

  const counted = countedIn(game);
  const found = phase === 'praise' || phase === 'end';
  const choice = (answer: Answer) => ({
    glows: showsAnswer(game, answer),
    picked: phase === 'count' && picked === answer,
    // When both are counted, and not again when the question is repeated.
    shake: phase === 'ask' && picked === answer ? misses : undefined,
    onTap: () => dispatch({ type: 'tap', answer }),
  });
  return (
    <View style={styles.screen}>
      <Hills />
      <Text accessibilityRole="header" style={styles.title}>
        Tko ima više?
      </Text>
      <View style={styles.bubble}>
        <BubbleText style={styles.bubbleText} text={bubbleText(game, saying)} />
      </View>
      <Pressable
        disabled={!mayShorten(game)}
        accessible={mayShorten(game)}
        accessibilityRole="button"
        accessibilityLabel="Dosta brojanja"
        onPress={() => dispatch({ type: 'shorten' })}
        style={styles.timo}
      >
        {/* Not a number on his chest: it could look like the answer. */}
        <Timo mood={moodOf(game)} letter="?" />
      </Pressable>
      {phase === 'ask' && open && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Poslušaj opet"
          onPress={() => dispatch({ type: 'repeat' })}
          style={styles.listen}
        >
          <Icon paths={LOUDSPEAKER} size={56} color="#FFFFFF" />
        </Pressable>
      )}

      {SIDES.map((side) => (
        <Friend
          key={side}
          side={side}
          found={found && (answerOf(round) === side || answerOf(round) === 'same')}
        />
      ))}
      {SIDES.map((side) => (
        <Choice
          key={`${at} ${side}`}
          label={LABELS[side]}
          place={{ left: LEFTS[side], top: GROUP.top }}
          style={styles.group}
          {...choice(side)}
        >
          {ballsAt(round[side]).map(({ x, y }, ball) => {
            // Yellow while they are counted, then they have their own colour again.
            const lit = phase === 'count' && ball < counted[side];
            const backgroundColor = lit ? '#FFC533' : COLORS[side];
            return <View key={ball} style={[styles.ball, { left: x, top: y, backgroundColor }]} />;
          })}
        </Choice>
      ))}
      {SIDES.map(
        (side) =>
          counted[side] === round[side] && (
            <Pop key={`${at} ${side}`} style={[styles.number, { left: NUMBER.lefts[side] }]}>
              <Text style={styles.numberText}>{round[side]}</Text>
            </Pop>
          ),
      )}

      {phase === 'end' ? (
        <View style={styles.again}>
          <AgainButton onPress={() => dispatch({ type: 'start', rounds: newGame() })} />
        </View>
      ) : (
        offersSame(at) && (
          <Choice
            key={`${at} same`}
            label="Isto"
            place={SAME}
            style={styles.same}
            named={saying === ABOUT_SAME ? say : undefined}
            {...choice('same')}
          >
            <Text style={styles.sameText}>= Isto</Text>
          </Choice>
        )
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

/** `saying` is the line that Timo says or has said last. */
function bubbleText(game: MoreGame, saying?: string): string {
  const { phase, say } = game;
  if (phase === 'praise' || phase === 'end') return voiceLines.bravo.text;
  if ((saying ?? say[0]) === 'help-shape') return voiceLines['help-shape'].text;
  return moreQuestion(game)
    .map((id) => voiceLines[id].text)
    .join(' ');
}

function moodOf({ phase, open, misses }: MoreGame): Mood {
  if (phase === 'praise' || phase === 'end') return 'cheer';
  if (phase === 'count' || !open) return 'show';
  return misses > 0 ? 'encourage' : 'think';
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
    left: 28,
    top: 150,
    width: 296,
    paddingVertical: 16,
    paddingHorizontal: 18,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
  },
  bubbleText: { ...text, fontSize: 32, lineHeight: 38, textAlign: 'center' },
  // His raised claws reach past this box, so nothing here may clip.
  timo: { position: 'absolute', left: 66, top: 410, width: 220 },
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
  group: { width: GROUP.width, height: GROUP.height, borderRadius: 44, borderWidth: BORDER },
  ball: {
    position: 'absolute',
    width: BALL,
    height: BALL,
    borderRadius: BALL / 2,
    borderWidth: 5,
    borderColor: '#34495A',
  },
  number: {
    position: 'absolute',
    top: NUMBER.top,
    width: NUMBER.size,
    height: NUMBER.size,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#12304A',
  },
  numberText: { ...text, fontSize: 60, lineHeight: 84, color: '#FFFFFF' },
  same: {
    width: SAME.width,
    height: SAME.height,
    borderRadius: 32,
    borderWidth: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sameText: { ...text, fontSize: 48, lineHeight: 64 },
  again: { position: 'absolute', ...AGAIN },
});
