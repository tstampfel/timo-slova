import { useMemo, useState } from 'react';

import { digits } from '../../content/numbers';
import { useConfetti } from '../confetti/useConfetti';
import { LessonScreen } from '../lesson/LessonScreen';
import type { NumberLesson, Point } from '../types';
import { CountingScreen } from './CountingScreen';
import { leftOf } from './layout';

type Props = {
  number: NumberLesson;
  onNext: () => void; // after counting
  onHome: () => void;
};

/** Writes the digits of a number, then counts it. Mount it anew (with a key) for another number. */
export function NumberLessonScreen({ number, onNext, onHome }: Props) {
  const { value, glyphs } = number;
  const confetti = useConfetti(useMemo(() => ({ kind: 'number', value }), [value]));
  const [written, setWritten] = useState(0);
  const [before, setBefore] = useState<Point[][]>();

  const digit = (at: number) => digits.find(({ id }) => id === glyphs[at]);
  const glyph = digit(written);
  if (!glyph) {
    return <CountingScreen value={value} confetti={confetti} onNext={onNext} onHome={onHome} />;
  }

  function goOn(ink: Point[][]) {
    const next = digit(written + 1);
    if (next && glyph) setBefore(leftOf(next, glyph, ink));
    setWritten(written + 1);
  }

  // Both digits of 10 are known by then, so they have only the last two steps.
  const ten = glyphs.length > 1;
  const last = written === glyphs.length - 1;
  return (
    <LessonScreen
      key={glyph.id}
      glyph={glyph}
      before={before}
      start={ten ? 'help' : undefined}
      doneSound={ten && last ? 'ten-written' : undefined}
      onNext={goOn}
    />
  );
}
