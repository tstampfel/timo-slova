import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { sayAll, stop } from '../voice';
import { useAway } from '../voice/useAway';

/** After a lesson: at once, and twice more if the child does not tap. */
const SAY_AT_MS = [0, 8000, 20_000];
const WAVE_MS = 1500;

type Invitation = {
  visit: object | undefined; // a new object for every visit to the map
  line: string; // voice line ID
  ready: boolean; // the child can see whom he is talking about
  repeat: boolean; // after a lesson; a map opened normally says it only once
  /** Called after 8 seconds in place of the repeats, and then he is quiet. Keep it stable. */
  offer?: () => void;
};

/** Timo invites the child to the next letter or number. Tells whether he waves now. */
export function useInvitation({ visit, line, ready, repeat, offer }: Invitation): boolean {
  const open = useIsFocused();
  const away = useAway();
  const [waving, setWaving] = useState(false);
  const said = useRef<{ visit?: object; times: number }>({ times: 0 });
  const talking = useRef(false);
  const active = ready && open && !away;

  useEffect(() => {
    if (!active) return;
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
    // What was said before the child looked away is not said again.
    const timers = SAY_AT_MS.slice(0, count).flatMap((ms, time) =>
      time < said.current.times ? [] : setTimeout(() => speak(time), ms),
    );
    return () => {
      timers.forEach(clearTimeout);
      clearTimeout(waveOver);
      setWaving(false);
    };
  }, [active, visit, line, repeat, offer]);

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
