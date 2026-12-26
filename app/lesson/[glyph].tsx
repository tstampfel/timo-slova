import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { letters } from '../../content/letters';
import { isDone } from '../../src/engine/session';
import { LessonScreen } from '../../src/lesson/LessonScreen';
import { worldOf } from '../../src/map/lettersMap';
import { WorkshopScreen } from '../../src/robot/WorkshopScreen';
import { currentProgress } from '../../src/storage/currentProgress';

/**
 * `rest` are the glyphs that follow in the same session, such as 'T' or 'T,O'. After the reward of
 * a new letter comes the workshop, and then the rest.
 */
export default function LessonRoute() {
  const router = useRouter();
  const { glyph: id, rest } = useLocalSearchParams<{ glyph: string; rest?: string }>();
  const glyph = letters.find((one) => one.id === id);
  const isNew = useIsNew(id);
  // The letter whose workshop is open. The next letter closes it, so the old lesson never comes back.
  const [workshopOf, setWorkshopOf] = useState<string>();
  if (!glyph) return <Redirect href="/" />;

  function playNext() {
    const [next, ...later] = rest!.split(',');
    router.setParams({ glyph: next, rest: later.join() });
  }

  if (workshopOf === glyph.id) {
    const toMap = () => router.dismissTo('/letters');
    return (
      <WorkshopScreen world={worldOf(glyph.id)!} onDone={rest ? playNext : toMap} onLeave={toMap} />
    );
  }

  const onNext = isNew ? () => setWorkshopOf(glyph.id) : rest ? playNext : undefined;
  // The key gives every lesson its own canvas, which must not remember the pen of the last one.
  return <LessonScreen key={glyph.id} glyph={glyph} onNext={onNext} />;
}

/** Whether the letter was not finished when its lesson began. */
function useIsNew(letter: string): boolean {
  const [isNew, setIsNew] = useState(false);
  useEffect(() => {
    let left = false;
    currentProgress().then((before) => {
      if (!left) setIsNew(!isDone(before, letter));
    });
    return () => {
      left = true;
    };
  }, [letter]);
  return isNew;
}
