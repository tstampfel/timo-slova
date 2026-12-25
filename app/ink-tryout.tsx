// TEMPORARY (#32): lets the owner try the ink, the touches and the voice on the real tablet.
// #10 removes this file, its link in app/index.tsx, and onTouches in WritingCanvas if unused.
import * as Speech from 'expo-speech';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { RATE, VOWEL_RATE, voiceLines } from '../content/voice-lines';
import { writingSquare } from '../src/canvas/ink';
import { type TouchReport, WritingCanvas } from '../src/canvas/WritingCanvas';
import type { Point } from '../src/types';
import { LONG_PAUSE, type Pauses, say, SHORT_PAUSE, stop } from '../src/voice';
import { chooseVoice, isOffline, PITCH } from '../src/voice/tabletVoice';

const CARD = { width: 808, height: 648 }; // from docs/design/Main.dc.html
const SQUARE = writingSquare(CARD);
const NO_TOUCHES: TouchReport = { touches: [], drawing: null, ignored: false };
// 1 is the normal voice.
const PITCHES = [1, 0.6, 0.5];
const SPEEDS = [1, 0.9, 0.85];
const PHRASES = ['Kreni od žute točke!', 'Skoro! Probaj još jednom.', 'Torta!', 'četiri'];
const SOUND_SPEEDS = [1, 0.75, 0.5, 0.35];
const LINE_SPEEDS = [1, 0.9, 0.8, 0.7];
const LINES = [
  'I kao iglu!',
  'Iii kao iglu!',
  'O kao oko!',
  'Ooo kao oko!',
  'Torta!',
  'Bravo!',
  'Kreni od žute točke!',
];
// The sentence of a letter with its two pauses, said as in the lesson (#97). C needs its recording:
// without it all three are only "Cvijet!".
const SENTENCES = [
  { letter: 'O', id: 'word-oko' },
  { letter: 'C', id: 'word-cvijet' },
];
const PAUSES: { label: string; pauses: Pauses }[] = [
  { label: 'zarezi', pauses: 'commas' },
  { label: 'kratka stanka', pauses: SHORT_PAUSE },
  { label: 'duža stanka', pauses: LONG_PAUSE },
];
const VOWELS = ['I', 'O', 'A', 'E', 'U'];
const CONSONANTS = ['T', 'M', 'S', 'L'];
function consonantSpellings(letter: string) {
  const small = letter.toLowerCase();
  return [small, letter, small + small, letter + small, letter + small + small];
}

const toolName = (pen: boolean) => (pen ? 'olovka' : 'prst');

export default function InkTryoutScreen() {
  const router = useRouter();
  const [lines, setLines] = useState<Point[][]>([]);
  const [canvasKey, setCanvasKey] = useState(0);
  const [report, setReport] = useState(NO_TOUCHES);
  const [ignored, setIgnored] = useState(0);
  const [lastLine, setLastLine] = useState<string>();
  const [showSounds, setShowSounds] = useState(true);
  const tool = useRef<string>(undefined); // of the last touch that drew
  useEffect(() => stop, []); // leaving the screen stops the voice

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
          <Button
            label={showSounds ? 'Pisanje' : 'Glasovi'}
            onPress={() => setShowSounds(!showSounds)}
          />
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
        <VoiceTest />
      </View>
      {showSounds ? (
        <SoundTest />
      ) : (
        <View style={styles.card}>
          <View style={[styles.line, { top: SQUARE.top - 2 }]} />
          <View style={[styles.line, { top: SQUARE.top + SQUARE.side - 2 }]} />
          <WritingCanvas key={canvasKey} lines={lines} onLine={onLine} onTouches={onTouches} />
        </View>
      )}
    </View>
  );
}

// The owner picks the speed of vowels and lines, and the spelling of consonants, by ear (#39).
// There is no choice of volume: Android already speaks at the highest one, 1, unless told otherwise.
function SoundTest() {
  const [soundSpeed, setSoundSpeed] = useState(VOWEL_RATE);
  const [lineSpeed, setLineSpeed] = useState(RATE);
  const [last, setLast] = useState('ništa');

  const speak = async (group: string, text: string, rate: number) => {
    const choice = `${group}: ${text}, ${rate}`;
    setLast(choice);
    try {
      const voice = chooseVoice(await Speech.getAvailableVoicesAsync());
      stop(); // after the wait, so quick taps do not queue up
      if (!voice) return setLast(`${choice} (nema hrvatskog glasa)`);
      Speech.speak(text, { language: 'hr', voice, pitch: PITCH, rate });
    } catch {
      setLast(`${choice} (glas ne radi)`);
    }
  };

  const sample = (group: string, text: string, rate: number) => (
    <Pressable
      key={text}
      accessibilityRole="button"
      onPress={() => speak(group, text, rate)}
      style={[styles.spelling, last.startsWith(`${group}: ${text},`) && styles.chosen]}
    >
      <Text style={styles.spellingText}>{text}</Text>
    </Pressable>
  );

  const sentence = (letter: string, id: string, label: string, pauses: Pauses) => {
    const choice = `${letter} kao: ${label}`;
    return (
      <Pressable
        key={choice}
        accessibilityRole="button"
        onPress={() => {
          setLast(choice);
          say(id, pauses);
        }}
        style={[styles.spelling, last === choice && styles.chosen]}
      >
        <Text style={styles.spellingText}>{choice}</Text>
      </Pressable>
    );
  };

  return (
    <View style={styles.sounds}>
      <Choice
        label="Glasovi"
        options={SOUND_SPEEDS}
        value={soundSpeed}
        onChange={setSoundSpeed}
        big
      />
      <Choice
        label="Rečenice"
        options={LINE_SPEEDS}
        value={lineSpeed}
        onChange={setLineSpeed}
        big
      />
      <Text style={styles.last}>Zadnje: {last}</Text>
      <ScrollView contentContainerStyle={styles.letters}>
        {SENTENCES.map(({ letter, id }) => (
          <View key={id} style={styles.lines}>
            {PAUSES.map(({ label, pauses }) => sentence(letter, id, label, pauses))}
          </View>
        ))}
        <View style={styles.lines}>{LINES.map((text) => sample('Rečenica', text, lineSpeed))}</View>
        <View style={styles.lines}>
          {VOWELS.map((letter) =>
            sample(letter, voiceLines[`sound-${letter.toLowerCase()}`].text, soundSpeed),
          )}
        </View>
        {CONSONANTS.map((letter) => (
          <View key={letter} style={styles.letter}>
            <Text style={styles.letterName}>{letter}</Text>
            {consonantSpellings(letter).map((text) => sample(letter, text, soundSpeed))}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

function VoiceTest() {
  const [voices, setVoices] = useState<Speech.Voice[]>();
  const [failed, setFailed] = useState(false);
  const [pitch, setPitch] = useState(PITCH);
  const [speed, setSpeed] = useState(RATE);
  const [tapped, setTapped] = useState<string>();

  useEffect(() => {
    Speech.getAvailableVoicesAsync().then(
      (all) => setVoices(all.filter((voice) => voice.language.startsWith('hr'))),
      () => setFailed(true),
    );
  }, []);

  // Speaks directly, because say() in src/voice always uses the chosen pitch and speed.
  const speak = (text: string, voice?: string) => {
    stop();
    if (!voice) return;
    Speech.speak(text, { language: 'hr', voice, pitch, rate: speed });
  };
  const tryVoice = (voice: string) => {
    setTapped(voice);
    speak(PHRASES[0], voice);
  };
  const current = tapped ?? (voices && chooseVoice(voices));

  return (
    <ScrollView style={styles.voices} contentContainerStyle={styles.voicesContent}>
      <View style={styles.samples}>
        {PHRASES.map((text) => (
          <Pressable
            key={text}
            accessibilityRole="button"
            onPress={() => speak(text, current)}
            style={styles.sample}
          >
            <Text style={styles.sampleText}>{text}</Text>
          </Pressable>
        ))}
      </View>
      <Choice label="Visina" options={PITCHES} value={pitch} onChange={setPitch} />
      <Choice label="Brzina" options={SPEEDS} value={speed} onChange={setSpeed} />
      <Text style={styles.text}>Hrvatski glasovi (dodirni za probu):</Text>
      <Text style={styles.small}>Zadnji odabran: {tapped ?? 'nijedan'}</Text>
      <View>
        {failed && <Text style={styles.small}>Popis se ne može učitati.</Text>}
        {voices?.length === 0 && <Text style={styles.small}>Nema nijednog.</Text>}
        {voices?.map(({ identifier }) =>
          !isOffline(identifier) ? (
            <Text key={identifier} style={[styles.small, styles.voice]}>
              {identifier} (ne koristi se, može tražiti internet)
            </Text>
          ) : (
            <Pressable
              key={identifier}
              accessibilityRole="button"
              onPress={() => tryVoice(identifier)}
              style={[styles.voice, styles.available, identifier === tapped && styles.chosen]}
            >
              <Text style={styles.small}>{identifier}</Text>
            </Pressable>
          ),
        )}
      </View>
    </ScrollView>
  );
}

type ChoiceProps = {
  label: string;
  options: number[];
  value: number;
  onChange: (option: number) => void;
  big?: boolean;
};

function Choice({ label, options, value, onChange, big }: ChoiceProps) {
  return (
    <View style={styles.row}>
      <Text style={[styles.text, styles.choiceLabel, big && styles.bigLabel]}>{label}</Text>
      {options.map((option) => (
        <Pressable
          key={option}
          accessibilityRole="button"
          accessibilityState={{ selected: option === value }}
          onPress={() => onChange(option)}
          style={[styles.choice, big && styles.bigChoice, option === value && styles.chosen]}
        >
          <Text style={big ? styles.last : styles.text}>{option}</Text>
        </Pressable>
      ))}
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
    paddingBottom: 60, // the tablet's navigation bar covers this part
    backgroundColor: '#BFE4F2',
  },
  panel: { width: 392, height: CARD.height, gap: 16 },
  row: { flexDirection: 'row', gap: 16 },
  text: { fontSize: 22, lineHeight: 32, color: '#12304A' },
  small: { fontSize: 16, lineHeight: 24, color: '#12304A' },
  voices: { flex: 1 },
  voicesContent: { gap: 8 },
  samples: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sample: { padding: 10, borderRadius: 16, backgroundColor: '#12304A' },
  sampleText: { fontSize: 18, color: '#FFFFFF' },
  voice: { padding: 10, marginBottom: 8 },
  available: { borderRadius: 16, backgroundColor: '#FFFFFF' },
  choiceLabel: { width: 72, paddingVertical: 6 },
  choice: {
    minWidth: 72,
    paddingVertical: 6,
    alignItems: 'center',
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
  },
  bigLabel: { width: 112, paddingVertical: 18 },
  bigChoice: { minWidth: 136, paddingVertical: 12 },
  chosen: { backgroundColor: '#FFC533' },
  button: { padding: 16, borderRadius: 24, backgroundColor: '#12304A' },
  buttonText: { fontSize: 22, color: '#FFFFFF', textAlign: 'center' },
  card: { ...CARD, borderRadius: 44, backgroundColor: '#FFFFFF' },
  sounds: { ...CARD, gap: 12 },
  last: { fontSize: 32, lineHeight: 44, color: '#12304A' },
  letters: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, paddingBottom: 16 },
  lines: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    padding: 16,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
  },
  letter: { width: 256, padding: 16, gap: 12, borderRadius: 24, backgroundColor: '#FFFFFF' },
  letterName: { fontSize: 32, lineHeight: 40, color: '#12304A', textAlign: 'center' },
  spelling: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 20,
    backgroundColor: '#BFE4F2',
  },
  spellingText: { fontSize: 32, lineHeight: 40, color: '#12304A', textAlign: 'center' },
  line: { position: 'absolute', left: 48, right: 48, height: 4, backgroundColor: '#8CB9D6' },
});
