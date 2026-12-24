// TEMPORARY (#32): lets the owner try the ink, the touches and the voice on the real tablet.
// #10 removes this file, its link in app/index.tsx, and onTouches in WritingCanvas if unused.
import * as Speech from 'expo-speech';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { voiceLines } from '../content/voice-lines';
import { writingSquare } from '../src/canvas/ink';
import { type TouchReport, WritingCanvas } from '../src/canvas/WritingCanvas';
import type { Point } from '../src/types';
import { say, stop } from '../src/voice';

const CARD = { width: 808, height: 648 }; // from docs/design/Main.dc.html
const SQUARE = writingSquare(CARD);
const NO_TOUCHES: TouchReport = { touches: [], drawing: null, ignored: false };
const DEEP_PITCH = 0.7; // 1 is the normal pitch

const toolName = (pen: boolean) => (pen ? 'olovka' : 'prst');

export default function InkTryoutScreen() {
  const router = useRouter();
  const [lines, setLines] = useState<Point[][]>([]);
  const [canvasKey, setCanvasKey] = useState(0);
  const [report, setReport] = useState(NO_TOUCHES);
  const [ignored, setIgnored] = useState(0);
  const [lastLine, setLastLine] = useState<string>();
  const tool = useRef<string>(undefined); // of the last touch that drew

  const onTouches = (next: TouchReport) => {
    setReport(next);
    if (next.ignored) setIgnored((count) => count + 1);
    if (next.drawing) tool.current = toolName(next.drawing.pen);
  };
  const onLine = (line: Point[]) => {
    setLines((before) => [...before, line]);
    setLastLine(tool.current);
  };
  // A new canvas also drops a line that is not finished yet, and forgets when the pen was last used.
  const clear = () => {
    setCanvasKey((key) => key + 1);
    setLines([]);
    setReport(NO_TOUCHES);
    setIgnored(0);
    setLastLine(undefined);
  };

  const { touches, drawing } = report;
  return (
    <View style={styles.screen}>
      <View style={styles.panel}>
        <View style={styles.row}>
          <Button label="Natrag" onPress={() => router.back()} />
          <Button label="Obriši" onPress={clear} />
        </View>
        <View>
          <Text style={styles.text}>Zadnja crta: {lastLine ?? 'nema'}</Text>
          <Text style={styles.text}>
            Dodiri na kartici: {touches.length}
            {touches.length > 0 && ` (br. ${touches.map((id) => id + 1).join(', ')})`}
          </Text>
          <Text style={styles.text}>
            Piše: {drawing ? `br. ${drawing.id + 1}, ${toolName(drawing.pen)}` : 'ništa'}
          </Text>
          <Text style={styles.text}>Zanemareni dodiri: {ignored}</Text>
        </View>
        <Button label={voiceLines['step-trace'].text} onPress={() => say('step-trace')} />
        <Button label={voiceLines['sound-i'].text} onPress={() => say('sound-i')} />
        <CroatianVoices />
      </View>
      <View style={styles.card}>
        <View style={[styles.line, { top: SQUARE.top - 2 }]} />
        <View style={[styles.line, { top: SQUARE.top + SQUARE.side - 2 }]} />
        <WritingCanvas key={canvasKey} lines={lines} onLine={onLine} onTouches={onTouches} />
      </View>
    </View>
  );
}

function CroatianVoices() {
  const [voices, setVoices] = useState<Speech.Voice[]>();
  const [failed, setFailed] = useState(false);
  const [deep, setDeep] = useState(false);
  const [tapped, setTapped] = useState<string>();

  useEffect(() => {
    Speech.getAvailableVoicesAsync().then(
      (all) => setVoices(all.filter((voice) => voice.language.startsWith('hr'))),
      () => setFailed(true),
    );
  }, []);

  const tryVoice = (voice: string) => {
    setTapped(voice);
    stop();
    Speech.speak(voiceLines['step-trace'].text, {
      language: 'hr',
      voice,
      pitch: deep ? DEEP_PITCH : 1,
    });
    // Android keeps the last pitch, also for say(). This silent line sets it back to normal.
    Speech.speak('', { language: 'hr', voice, pitch: 1 });
  };

  return (
    <View style={styles.voices}>
      <View style={styles.row}>
        <Text style={styles.text}>Dublji glas</Text>
        <Switch accessibilityLabel="Dublji glas" value={deep} onValueChange={setDeep} />
      </View>
      <Text style={styles.text}>Hrvatski glasovi (dodirni za probu):</Text>
      <Text style={styles.small}>Zadnji odabran: {tapped ?? 'nijedan'}</Text>
      <ScrollView>
        {failed && <Text style={styles.small}>Popis se ne može učitati.</Text>}
        {voices?.length === 0 && <Text style={styles.small}>Nema nijednog.</Text>}
        {voices?.map(({ identifier }) =>
          identifier.endsWith('-network') ? (
            <Text key={identifier} style={[styles.small, styles.voice]}>
              {identifier} (nije dostupan, treba internet)
            </Text>
          ) : (
            <Pressable
              key={identifier}
              accessibilityRole="button"
              onPress={() => tryVoice(identifier)}
              style={[styles.voice, styles.available, identifier === tapped && styles.tapped]}
            >
              <Text style={styles.small}>{identifier}</Text>
            </Pressable>
          ),
        )}
      </ScrollView>
    </View>
  );
}

function Button({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.button}>
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
    backgroundColor: '#BFE4F2',
  },
  panel: { width: 392, height: CARD.height, gap: 16 },
  row: { flexDirection: 'row', gap: 16 },
  text: { fontSize: 22, lineHeight: 32, color: '#12304A' },
  small: { fontSize: 16, lineHeight: 24, color: '#12304A' },
  voices: { flex: 1, gap: 4 },
  voice: { padding: 10, marginBottom: 8 },
  available: { borderRadius: 16, backgroundColor: '#FFFFFF' },
  tapped: { backgroundColor: '#FFC533' },
  button: { padding: 16, borderRadius: 24, backgroundColor: '#12304A' },
  buttonText: { fontSize: 22, color: '#FFFFFF', textAlign: 'center' },
  card: { ...CARD, borderRadius: 44, backgroundColor: '#FFFFFF' },
  line: { position: 'absolute', left: 48, right: 48, height: 4, backgroundColor: '#8CB9D6' },
});
