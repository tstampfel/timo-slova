import { Redirect, useLocalSearchParams } from 'expo-router';

import { letters } from '../../content/letters';
import { digits } from '../../content/numbers';
import { LessonScreen } from '../../src/lesson/LessonScreen';

export default function LessonRoute() {
  const { glyph: id } = useLocalSearchParams<{ glyph: string }>();
  const glyph = [...letters, ...digits].find((one) => one.id === id);
  if (!glyph) return <Redirect href="/" />;
  // The key gives every lesson its own canvas, which must not remember the pen of the last one.
  return <LessonScreen key={glyph.id} glyph={glyph} />;
}
