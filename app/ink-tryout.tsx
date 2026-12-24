// TEMPORARY (#32): lets the owner try the ink, the touches and the voice on the real tablet.
// #10 removes this file, its link in app/index.tsx, and onTouches in WritingCanvas if unused.
import * as Speech from 'expo-speech';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { voiceLines } from '../content/voice-lines';
import { writingSquare } from '../src/canvas/ink';
import { type TouchReport, WritingCanvas } from '../src/canvas/WritingCanvas';
import type { Point } from '../src/types';
import { say } from '../src/voice';

const CARD = { width: 808, height: 648 }; // from docs/design/Main.dc.html
const SQUARE = writingSquare(CARD);
const NO_TOUCHES: TouchReport = { touches: [], drawing: null, ignored: false };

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

  useEffect(() => {
    Speech.getAvailableVoicesAsync().then(
      (all) => setVoices(all.filter((voice) => voice.language.startsWith('hr'))),
      () => setFailed(true),
    );
  }, []);

  return (
    <ScrollView style={styles.voices}>
      <Text style={styles.text}>Hrvatski glasovi:</Text>
      {failed && <Text style={styles.small}>Popis se ne može učitati.</Text>}
      {voices?.length === 0 && <Text style={styles.small}>Nema nijednog.</Text>}
      {voices?.map(({ identifier }) => (
        <Text key={identifier} style={styles.small}>
          {identifier}
          {identifier.endsWith('-network') && ' (nije dostupan, treba internet)'}
        </Text>
      ))}
    </ScrollView>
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
  voices: { flex: 1 },
  button: { padding: 16, borderRadius: 24, backgroundColor: '#12304A' },
  buttonText: { fontSize: 22, color: '#FFFFFF', textAlign: 'center' },
  card: { ...CARD, borderRadius: 44, backgroundColor: '#FFFFFF' },
  line: { position: 'absolute', left: 48, right: 48, height: 4, backgroundColor: '#8CB9D6' },
});
