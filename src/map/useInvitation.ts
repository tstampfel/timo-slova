import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { sayAll, stop } from '../voice';
import { useAway } from '../voice/useAway';

/** The wait before each line. After a lesson: at once, and twice more if the child does not tap. */
const WAIT_MS = [0, 8000, 12_000];
const WAVE_MS = 1500;

type Invitation = {
  visit: object | undefined; // a new object for every visit to the map
  line: string; // voice line ID
  ready: boolean; // the child can see whom he is talking about
  repeat: boolean; // after a lesson; a map opened normally says it only once
  /** Called after 8 seconds in place of the repeats, and then he is quiet. Keep it stable. */
  offer?: () => void;
  /** How often the child has touched the map. Each touch starts the wait for the next line again. */
  taps?: number;
};

/** Timo invites the child to the next letter or number. Tells whether he waves now. */
export function useInvitation(invitation: Invitation): boolean {
  const { visit, line, ready, repeat, offer, taps } = invitation;
  const open = useIsFocused();
  const away = useAway();
  const [waving, setWaving] = useState(false);
  const said = useRef<{ visit?: object; times: number }>({ times: 0 });
  const talking = useRef(false);
  const active = ready && open && !away;

  // On the way back the map still shows the visit before for a moment. Nothing is said for that one.
  const over = useRef<object>(undefined);
  useEffect(() => {
    if (!open) over.current = visit;
  }, [open, visit]);

  useEffect(() => {
    if (!active || visit === over.current) return;
    if (said.current.visit !== visit) said.current = { visit, times: 0 };
    const count = offer ? 2 : repeat ? 3 : 1;

    let waveOver: ReturnType<typeof setTimeout>;
    const speak = (time: number) => {
      said.current.times = time + 1;
      if (time > 0) {
        setWaving(true);
        waveOver = setTimeout(() => setWaving(false), WAVE_MS);
        if (offer) return offer();
      }
      talking.current = true;
      sayAll([line]).then(() => (talking.current = false));
    };
    // Goes on where it was when the child looked away or tapped, so it is never more than `count`.
    let timer: ReturnType<typeof setTimeout>;
    const waitForNext = () => {
      const time = said.current.times;
      if (time === count) return;
      timer = setTimeout(() => {
        speak(time);
        waitForNext();
      }, WAIT_MS[time]);
    };
    waitForNext();
    return () => {
      clearTimeout(timer);
      clearTimeout(waveOver);
      setWaving(false);
    };
  }, [active, visit, line, repeat, offer, taps]);

  // Not when a lesson opens above the map: that one may talk already. See useLeaveFor.
  useEffect(() => {
    if (away && talking.current) stop();
  }, [away]);
  useEffect(
    () => () => {
      if (talking.current) stop();
    },
    [],
  );

  return waving;
}
