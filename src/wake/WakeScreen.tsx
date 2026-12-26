import { Canvas, Group } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { letters } from '../../content/letters';
import type { NamedRobot } from '../../content/robots';
import { voiceLines } from '../../content/voice-lines';
import { Confetti } from '../confetti/Confetti';
import { wakeRobot } from '../storage/currentProgress';
import { Timo } from '../timo/Timo';
import { Hills } from '../ui/Hills';
import { HOUSE, Icon } from '../ui/Icon';
import { useClock } from '../ui/useClock';
import { useLeaving } from '../ui/useLeaving';
import { say, stop } from '../voice';
import { afterSpeech } from '../voice/afterSpeech';
import { useAway } from '../voice/useAway';
import { LetterCard } from '../word/LetterCard';
import { DANCE_MS, type Stage, WAVE_MS } from './motion';
import { MovingRobot } from './RobotScene';

// Sizes and colours from docs/design/RobotZiv.dc.html, on its 1280 x 800 screen.

const ASLEEP_MS = 800; // the child sees the closed eyes first
const ROBOT = { x: 820, y: 366, scale: 1.15 };
const AREA = { left: 500, top: 60, width: 640, height: 520 }; // of the robot, with room to dance
const PLACE = [
  { translateX: ROBOT.x - AREA.left },
  { translateY: ROBOT.y - AREA.top },
  { scale: ROBOT.scale },
];

type Props = { robot: NamedRobot; onGreeted: () => void; onLeave: () => void };

/**
 * The robot of a finished world wakes up, waves, dances and tells its name. It is awake, and saved,
 * when it has danced. Then the child can write the name.
 */
export function WakeScreen({ robot: { world, name }, onGreeted, onLeave }: Props) {
  const [stage, setStage] = useState<Stage>('asleep');
  const away = useAway();
  const { leaving, go } = useLeaving();
  const { ms } = useClock(stage !== 'asleep' && !away);
  const hello = `${name.sound}-start`;

  useEffect(() => {
    if (away || leaving) return; // after the background this stage starts again
    ms.set(0);
    if (stage === 'greeting') return afterSpeech(say(hello), onGreeted);
    if (stage === 'waving') say('robot-alive');
    const [time, next] = AFTER[stage];
    const timer = setTimeout(() => setStage(next), time);
    return () => clearTimeout(timer);
  }, [stage, away, leaving, ms, hello, onGreeted]);
  // After the one above, which must be cancelled first. Timo may still speak when the dance begins.
  useEffect(() => {
    if (!away) return stop;
  }, [away]);

  const danced = stage === 'greeting';
  useEffect(() => {
    if (danced) wakeRobot(world);
  }, [danced, world]);

  const alive = stage !== 'asleep';
  return (
    <View style={styles.screen}>
      <Hills />
      {(stage === 'dancing' || danced) && <Confetti size="big" around={ROBOT} hidden={leaving} />}
      {alive && (
        <Text accessibilityRole="header" style={styles.title}>
          {voiceLines['robot-alive'].text}
        </Text>
      )}
      <View style={styles.timo}>
        <Timo mood={alive ? 'cheer' : 'watch'} letter={name.glyphs[0]} />
      </View>
      <Canvas style={styles.robot} pointerEvents="none">
        <Group transform={PLACE}>
          <MovingRobot world={world} stage={stage} ms={ms} />
        </Group>
      </Canvas>
      {danced && (
        <>
          <View style={styles.bubble}>
            <Text style={styles.bubbleText}>{voiceLines[hello].text}</Text>
          </View>
          <View accessible accessibilityLabel={name.id} style={styles.name}>
            {name.glyphs.map((id, i) => (
              <LetterCard
                key={i}
                glyph={letters.find((letter) => letter.id === id)!}
                look="white"
                size={124}
                framed={i === 0}
                popped={false}
              />
            ))}
          </View>
        </>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Natrag"
        onPress={go(onLeave)}
        style={styles.home}
      >
        <Icon paths={[HOUSE]} size={38} color="#12304A" />
      </Pressable>
    </View>
  );
}

const AFTER: Record<Exclude<Stage, 'greeting'>, [ms: number, next: Stage]> = {
  asleep: [ASLEEP_MS, 'waving'],
  waving: [WAVE_MS, 'dancing'],
  dancing: [DANCE_MS, 'greeting'],
};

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
  title: {
    position: 'absolute',
    left: 132,
    top: 26,
    fontFamily: 'Baloo2_700Bold',
    fontSize: 52,
    lineHeight: 66,
    color: '#12304A',
  },
  robot: { position: 'absolute', ...AREA },
  // His raised claws reach past this box, so nothing here may clip.
  timo: { position: 'absolute', left: 120, top: 330, width: 250 },
  bubble: {
    position: 'absolute',
    left: 60,
    top: 190,
    width: 410,
    paddingVertical: 16,
    paddingHorizontal: 22,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
  },
  bubbleText: {
    fontFamily: 'Baloo2_700Bold',
    fontSize: 34,
    lineHeight: 40,
    color: '#12304A',
    textAlign: 'center',
  },
  name: { position: 'absolute', left: 540, top: 606, flexDirection: 'row', gap: 22 },
});
