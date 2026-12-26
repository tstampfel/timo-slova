import { useEffect, useEffectEvent } from 'react';
import type { SharedValue } from 'react-native-reanimated';

const REMIND_MS = 8000;
const CHECK_MS = 250; // how often to look whether the line is finished

/**
 * Calls `remind` when the child has done nothing for 8 seconds while `waits`. Never in the middle of
 * a line: then the 8 seconds begin again when it is finished.
 */
export function useReminder(waits: boolean, drawing: SharedValue<boolean>, remind: () => void) {
  const draws = useEffectEvent(() => drawing.get());
  const due = useEffectEvent(remind);
  useEffect(() => {
    if (!waits) return;
    let timer: ReturnType<typeof setTimeout>;
    const wait = () => {
      timer = setTimeout(() => (draws() ? waitForLine() : due()), REMIND_MS);
    };
    const waitForLine = () => {
      timer = setTimeout(() => (draws() ? waitForLine() : wait()), CHECK_MS);
    };
    wait();
    return () => clearTimeout(timer);
  }, [waits]);
}
