import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';

import { letters } from '../../content/letters';
import { digits } from '../../content/numbers';
import { LessonScreen } from '../../src/lesson/LessonScreen';

/** `rest` are the glyphs that follow in the same session, such as 'T' or 'T,O'. */
export default function LessonRoute() {
  const router = useRouter();
  const { glyph: id, rest } = useLocalSearchParams<{ glyph: string; rest?: string }>();
  const glyph = [...letters, ...digits].find((one) => one.id === id);
  if (!glyph) return <Redirect href="/" />;

  function playNext() {
    const [next, ...later] = rest!.split(',');
    router.setParams({ glyph: next, rest: later.join() });
  }

  // The key gives every lesson its own canvas, which must not remember the pen of the last one.
  return <LessonScreen key={glyph.id} glyph={glyph} onNext={rest ? playNext : undefined} />;
}
