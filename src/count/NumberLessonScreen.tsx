import { useCallback, useMemo, useState } from 'react';

import { digits } from '../../content/numbers';
import { useConfetti } from '../confetti/useConfetti';
import { hasFullBox } from '../engine/tens';
import { LessonScreen } from '../lesson/LessonScreen';
import { finishNumber, keepNumberDates } from '../storage/currentProgress';
import type { NumberLesson, Point } from '../types';
import { CountingScreen } from './CountingScreen';
import { besideFirst, leftOf } from './layout';
import { TensScreen } from './TensScreen';
import { tensDone } from './texts';

type Props = {
  number: NumberLesson;
  onNext: () => void; // when the number is finished
  onHome: () => void;
};

/**
 * Writes the digits of a number, then counts it. From 11 on it is counted first, and finished when it
 * is written. Mount it anew (with a key) for another number.
 */
export function NumberLessonScreen({ number, onNext, onHome }: Props) {
  const { value, glyphs } = number;
  const tens = hasFullBox(value);
  const confetti = useConfetti(useMemo(() => ({ kind: 'number', value }), [value]));
  const [counted, setCounted] = useState(!tens);
  const [written, setWritten] = useState(0);
  const [before, setBefore] = useState<Point[][]>();
  const [first, second] = useMemo(() => placedDigits(glyphs), [glyphs]);
  const finish = useCallback(() => void finishNumber(value), [value]);

  if (!counted) {
    const write = () => {
      keepNumberDates();
      setCounted(true);
    };
    return <TensScreen value={value} onNext={write} onHome={onHome} />;
  }
  const glyph = written === 0 ? first : written === 1 ? second : undefined;
  if (!glyph) {
    return <CountingScreen value={value} confetti={confetti} onNext={onNext} onHome={onHome} />;
  }

  const last = written === glyphs.length - 1;
  function goOn(ink: Point[][]) {
    if (tens && last) return onNext();
    if (second && !last) setBefore(leftOf(second, first, ink));
    setWritten(written + 1);
  }

  // Both digits of a number from 10 on are known by then, so they have only the last two steps.
  const two = second !== undefined;
  return (
    <LessonScreen
      key={written}
      glyph={glyph}
      before={before}
      start={two ? 'help' : undefined}
      doneSound={two && last ? (tens ? tensDone(value) : 'ten-written') : undefined}
      settles={tens} // "Dalje" before it was over the card
      confetti={tens && last ? confetti : undefined}
      onWritten={tens && last ? finish : undefined}
      onNext={goOn}
    />
  );
}

function placedDigits(ids: string[]) {
  const [first, second] = ids.map((id) => digits.find((digit) => digit.id === id)!);
  return [first, second && besideFirst(first, second)] as const;
}
