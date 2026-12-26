import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { voiceLines } from '../../content/voice-lines';
import { Bubble, MapTimo, StartButton } from './Invitation';
import { SPOTS, STARS, START, TIMO_SPOTS, TIMO_WIDTH, YELLOW_SIZE } from './layout';
import type { LettersMap, World } from './lettersMap';
import { Bounce, Pop } from './Moves';
import type { useShow } from './useShow';

const BUBBLE_WIDTH = 390;
const BUBBLE_GAP = 24; // clear of his claws

type LetterPathProps = {
  map: LettersMap;
  shown: World;
  begun: ReturnType<typeof useShow>;
  line?: string; // in Timo's bubble, a voice line ID; without one there is no bubble
  waving: boolean;
  onStart: () => void; // the session
  onPick: (letter: string) => void; // a finished letter alone
};

/**
 * The letters of the shown world, with Timo above the first letter of the session. He, the yellow
 * letter and "Kreni!" start the session; a finished letter can be tapped too. Any other world than
 * the current one shows only its finished letters. After a lesson everything comes step by step:
 * see useShow. The yellow letter takes a tap from the start.
 */
export function LetterPath(props: LetterPathProps) {
  const { map, shown, begun, line, waving, onStart, onPick } = props;
  const { yellow, finished } = map;
  const still = useReducedMotion();
  const isCurrent = shown.name === map.world.name;
  const fresh = finished !== undefined;

  // Until he hops, Timo stands above the letter just finished. That may be in the world before.
  const place = shown.letters.indexOf(fresh && !begun('hop') ? finished : map.session[0]);
  const timo = TIMO_SPOTS[place];
  const fromLeft = fresh && !shown.letters.includes(finished);
  // The world of the finished letter stays as it was until the map moves.
  const isWhole = isCurrent || (fresh && !begun('pop') && shown.letters.includes(finished));
  const invites = yellow && begun('hop') && isCurrent;

  return (
    <>
      {shown.letters.map((letter, i) => {
        const at = SPOTS[i];
        if (letter === yellow) {
          return (
            <Pressable
              key={letter}
              accessibilityRole="button"
              accessibilityLabel={`Slovo ${letter}`}
              onPress={onStart}
              style={({ pressed }) => [styles.place, around(at), pressed && styles.pressed]}
            >
              {begun('pop') ? (
                <Pop fresh={fresh} stars={STARS}>
                  <Circle letter={letter} look="yellow" big />
                </Pop>
              ) : (
                <Finishing letter={letter} {...{ map, begun }} />
              )}
            </Pressable>
          );
        }
        if (map.done.includes(letter)) {
          return (
            <Pressable
              key={letter}
              accessibilityRole="button"
              accessibilityLabel={`Slovo ${letter}`}
              onPress={() => onPick(letter)}
              style={({ pressed }) => [
                styles.place,
                around(at, CIRCLE_SIZE),
                pressed && styles.pressed,
              ]}
            >
              <Finishing letter={letter} {...{ map, begun }} />
            </Pressable>
          );
        }
        return (
          isWhole && (
            <View key={letter} style={[styles.place, around(at, CIRCLE_SIZE)]}>
              <Circle letter={letter} look="later" />
            </View>
          )
        );
      })}
      {timo && (
        <MapTimo
          at={timo}
          from={fromLeft ? { x: -TIMO_WIDTH, y: timo.y } : undefined}
          width={TIMO_WIDTH}
          letter={map.session[0]}
          hops={fresh && begun('hop')}
          waving={waving}
          onPress={onStart}
        />
      )}
      {/* Not before he has landed: he would hop through it. Without motion he is there at once. */}
      {invites && line && begun(still ? 'hop' : 'start') && (
        <Bubble
          text={voiceLines[line].text}
          style={{
            width: BUBBLE_WIDTH,
            top: timo.y,
            left: place < 2 ? timo.x + TIMO_WIDTH + BUBBLE_GAP : timo.x - BUBBLE_GAP - BUBBLE_WIDTH,
          }}
        />
      )}
      {invites && begun('start') && (
        <StartButton
          fresh={fresh}
          onPress={onStart}
          style={{ left: SPOTS[place].x - START.width / 2, top: START.top }}
        />
      )}
    </>
  );
}

/** A finished letter. The one of the last lesson is still yellow at first, and bounces to green. */
function Finishing({
  letter,
  map,
  begun,
}: { letter: string } & Pick<LetterPathProps, 'map' | 'begun'>) {
  const isNew = letter === map.finished;
  const look = isNew && !begun('bounce') ? 'yellow' : map.done.includes(letter) ? 'done' : 'later';
  return (
    <Bounce on={isNew && begun('bounce')}>
      <Circle letter={letter} look={look} />
    </Bounce>
  );
}

const LOOKS = {
  later: { back: '#D9ECF5', color: '#4A6B80' },
  yellow: { back: '#FFC533', color: '#12304A' },
  done: { back: '#1F8A6D', color: '#FFFFFF' },
};

type CircleProps = { letter: string; look: keyof typeof LOOKS; big?: boolean };

function Circle({ letter, look, big }: CircleProps) {
  const { back, color } = LOOKS[look];
  return (
    <View style={[styles.circle, big && styles.bigCircle, { backgroundColor: back }]}>
      <Text style={[styles.letter, big && styles.bigLetter, { color }]}>{letter}</Text>
    </View>
  );
}

const CIRCLE_SIZE = 104;

const around = ({ x, y }: { x: number; y: number }, size = YELLOW_SIZE) => ({
  left: x - size / 2,
  top: y - size / 2,
  width: size,
  height: size,
});

const styles = StyleSheet.create({
  place: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  pressed: { transform: [{ scale: 0.96 }] },
  circle: {
    width: CIRCLE_SIZE,
    height: CIRCLE_SIZE,
    borderWidth: 8,
    borderColor: '#FFFFFF',
    borderRadius: CIRCLE_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bigCircle: { width: YELLOW_SIZE, height: YELLOW_SIZE, borderRadius: YELLOW_SIZE / 2 },
  letter: { fontFamily: 'Baloo2_700Bold', fontSize: 58, lineHeight: 74 },
  bigLetter: { fontSize: 84, lineHeight: 106 },
});
