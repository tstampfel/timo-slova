import { useCallback, useEffect, useReducer, useRef, useState } from 'react';

import { sayAll, stop } from '../voice';
import { afterSpeech } from '../voice/afterSpeech';
import { SETTLE_MS } from '../ui/useJustOpened';
import { useAway } from '../voice/useAway';
import { nextRound, type Round, type RoundEvent, startRound } from './round';
import type { Task } from './tasks';

/** How long a number is the last lit one at least, also when it cannot be heard. */
const COUNT_MS = 700;
/** Longer than any number word. After it Timo counts on, if a voice never reports its end. */
const WORD_LIMIT_MS = 2000;
/** How long the written digit takes from the card to its row. */
export const MOVE_MS = 900;

/**
 * Runs the rounds: carries out what a round asks for and tells it when that is over. Starts with
 * `first`; a 'start' event begins the next round. Its task is always a new
 * object, but a new game may begin with the glyph of the last round. A `silent` task is over, and the
 * screen speaks now: nothing of its round is said again, also not after the background.
 */
export function useRound(first: Task, silent?: Task) {
  const [round, dispatch] = useReducer(nextRound, first, startRound);
  return { round, dispatch, ...useRoundPlay(round, dispatch, round.task, silent) };
}

/**
 * Carries out what a round asks for and tells it when that is over. `opened` is a new object for
 * every round that opens: only then the screen takes no touch for a moment.
 */
export function useRoundPlay(
  round: Round,
  dispatch: (event: Exclude<RoundEvent, { type: 'start' }>) => void,
  opened: object,
  silent?: Task,
) {
  const { task, phase, counted, lit, say } = round;
  const counting = phase === 'count';
  const number = counted[lit - 1];
  const away = useAway();

  const spoken = useRef<Promise<void>>(Promise.resolve());
  const [heard, setHeard] = useState<string[]>(); // the last list that is over
  // A sound is the question itself, so a line drawn before it was heard must not be a miss. Once it
  // was heard, the card stays open, also while Timo says it again.
  const [asked, setAsked] = useState<Task>(); // its question is over
  const [ended, setEnded] = useState<string[]>(); // as `heard`, but without a wait for a voice
  useEffect(() => {
    if (away || counting || task === silent) return; // said again from the start when the child comes back
    spoken.current = sayAll(say);
    let waiting = true;
    spoken.current.then(() => waiting && setEnded(say));
    const cancel = afterSpeech(spoken.current, () => {
      setHeard(say);
      setAsked(task);
    });
    return () => {
      waiting = false;
      cancel();
      stop();
      setHeard(undefined); // the same list may be said again
      setEnded(undefined);
    };
  }, [say, task, away, counting, silent]);

  useEffect(() => {
    if (away || !counting) return;
    let waiting = true;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const pause = (ms: number) =>
      new Promise<void>((resolve) => timers.push(setTimeout(resolve, ms)));
    const said = Promise.race([sayAll([`number-${number}`]), pause(WORD_LIMIT_MS)]);
    Promise.all([said, pause(COUNT_MS)]).then(() => {
      if (waiting) dispatch({ type: 'counted' });
    });
    return () => {
      waiting = false;
      timers.forEach(clearTimeout);
      stop();
    };
  }, [counting, number, away, dispatch]);

  const moving = phase === 'move';
  useEffect(() => {
    if (away || !moving) return;
    const arrival = setTimeout(() => dispatch({ type: 'moved' }), MOVE_MS);
    return () => clearTimeout(arrival);
  }, [moving, away, dispatch]);

  // As in a lesson, Timo is done when he has drawn and also finished talking.
  const [drawn, setDrawn] = useState(false);
  const onShown = useCallback(() => setDrawn(true), []);
  useEffect(() => {
    if (!drawn || away) return;
    let waiting = true;
    spoken.current.then(() => {
      if (!waiting) return; // the voice was stopped, because the child left
      setDrawn(false);
      dispatch({ type: 'shown' });
    });
    return () => {
      waiting = false;
    };
  }, [drawn, away, dispatch]);

  // The second tap of a double tap on "Dalje" lands on the card and may slide. A touch that begins
  // while the card takes no ink never becomes a line, so this is a state and not useJustOpened.
  const [settledOn, setSettledOn] = useState<object>(); // its round has been open for a moment
  useEffect(() => {
    const moment = setTimeout(() => setSettledOn(opened), SETTLE_MS);
    return () => clearTimeout(moment);
  }, [opened]);
  const settled = settledOn === opened;

  const mayWrite = !task.sound || task.inSight || asked === task;
  return {
    onShown,
    settled,
    allSaid: heard === say, // or there is no voice: see afterSpeech
    asked: asked === task, // Timo has asked for its glyph, and stays true
    // Not by `heard` alone: a very short recording can be over before afterSpeech notices it.
    mayRepeat: mayWrite && (ended === say || heard === say),
    takesInk: phase === 'write' && settled && mayWrite && !away,
  };
}
