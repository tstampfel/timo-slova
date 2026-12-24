# Timo: architecture

An offline Android tablet game that teaches young children to handwrite Croatian letters and words. The child teaches Timo, a robot who crash-landed and lost all his letters. Every letter written lights a lamp on Timo; every word written comes alive.

## Decisions

- Expo SDK 58, React Native, TypeScript. Android tablet, landscape.
- Installed from a laptop over USB. Never published to a store. No EAS.
- Built for one tablet: no profiles, settings, parents' screen or support for other devices.
- Fully offline. No backend, login, ads, analytics or AI model.
- Capital print letters first, taught by sound ("mmm", not "em").
- Handwriting is checked with geometry, not machine learning.
- Timo is drawn in code with Skia, not Rive.
- Timo is a tin toy robot: riveted metal plates, cog wheels, spring antenna, hose arms, claw hands. His cogs turn all the time, faster when he thinks or cheers, and stop when he sleeps.
- Timo speaks recorded lines. `expo-speech` is only a stand-in for lines not recorded yet.
- Microphone permission stays off (`recordAudioAndroid: false` in the expo-audio plugin).
- No "wrong" sound, no timer, no lives. A miss gives more help.
- Keep it simple: no state library, no database, no game engine.

## Learning loop

| Step | Croatian label | What happens |
| --- | --- | --- |
| watch | Gledaj | Timo draws the letter stroke by stroke and says its sound |
| trace | Prati | Wide path, numbered start dot, direction arrow |
| help | Pomozi | Faint shadow and start dots only |
| alone | Sam | Empty writing line |

Then Timo says the sound and a word ("M kao MAČKA!") and the letter turns into a picture. A session is one new letter, one review letter and one word, 5-10 minutes.

## Letter order

| World | Letters | Example words |
| --- | --- | --- |
| 1 | I T A M O | MAMA, TATA, TIMO, ATOM |
| 2 | E U S L | AUTO, STOL, SOL, METLA |
| 3 | N V K J | VUK, SOVA, SLON, VLAK, JAJE |
| 4 | R P D B | ROBOT, RIBA, PATKA, BROD |
| 5 | Z G C H F | ZEC, ZMAJ, KRUH, CVIJET |
| 6 | Č Ć Š Ž Đ | MIŠ, ŽABA, KUĆA, ĐAK |
| 7 | LJ NJ DŽ | KONJ, DŽEP, LJULJAČKA |

## Structure

```
app/            screens: home, lesson, word
src/engine/     lesson steps, next-letter rule
src/strokes/    stroke checker and its tests
src/timo/       robot drawing and moods
src/canvas/     ink, guides, sparks
src/voice/      line lookup and playback
content/        letters, words, voice lines
assets/         pictures; assets/voice/ is git-ignored
docs/           this file and the designs
```

`src/engine` and `src/strokes` are plain TypeScript. They must not import React, React Native or Skia.

Flow: canvas -> stroke checker -> lesson engine -> one reaction carried out by Timo, voice and world.

## Contracts

```ts
export type Point = { x: number; y: number };   // 0-100 inside the writing box, y down
export type Stroke = { path: string };          // SVG path in the same units
export type Letter = { id: string; sound: string; strokes: Stroke[]; words: string[] };

export type Step = 'watch' | 'trace' | 'help' | 'alone';
export type Mood = 'idle' | 'watch' | 'show' | 'cheer' | 'think' | 'encourage' | 'sleepy';

export type StrokeResult =
  | { ok: true }
  | { ok: false; why: 'start' | 'direction' | 'shape' | 'coverage' };

export type LessonState = { letter: string; step: Step; stroke: number; misses: number };
export type LessonEvent = { type: 'DEMO_DONE' } | { type: 'STROKE'; result: StrokeResult };
export type Reaction = {
  mood: Mood;
  say?: string;                       // voice line ID
  effect?: 'sparks' | 'comeAlive';
  replayStroke?: boolean;
};

// next(state, event) => { state, reaction }
// checkStroke(pen, stroke, tolerance) => StrokeResult

export type Progress = {
  version: 1;
  letters: Record<string, { done: boolean; missesPerStroke: number[]; lastSeen: string }>;
  words: string[];
  hand: 'left' | 'right';
};
```

## Stroke checker rules

- Resample the pen line to 32 evenly spaced points and compare with the expected stroke.
- Check start, direction, shape and coverage. Order is implicit: only the next stroke is expected.
- After 2 misses Timo shows the stroke again. After 4 they draw it together and move on; the letter returns next session.
- One pointer draws. While a pen is in use, touches are ignored. A short lift mid-stroke is joined.

## Voice

Line IDs map to a text and one or more recordings; never play the same version twice in a row. A build script (later) trims, levels and slightly pitches the recordings and saves a loudness curve that drives Timo's mouth.

## Not final

Stroke order and direction must follow the Croatian school standard (Bežen, Reberski, 2014). Until checked against it, mark letter data as placeholder. Do not commit scans of the handbook.

## Designs

`docs/design/*.dc.html` are mock sources, for reading: colours, sizes, robot shapes, copy. They are not runnable on their own and not code to import. `Main` = lesson, `Home` = map, `Nagrada` = reward, `Rijec` = magic word, `Timo` + `Moods` = robot. Font: Baloo 2.

## Build order

1. Project foundation
2. Stroke checker
3. Writing canvas
4. Lesson engine
5. Timo
6. Voice
7. Lesson screen with I, T, O
8. Test with a child, then tune
