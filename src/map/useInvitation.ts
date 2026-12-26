import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { sayAll, stop } from '../voice';
import { useAway } from '../voice/useAway';

/** The wait before each line. After a lesson: at once, and twice more if the child does not tap. */
const WAIT_MS = [0, 8000, 12_000];
const WAVE_MS = 1500;

type Invitation = {
  visit: object | undefined; // a new object for every visit to the map
  line?: string; // voice line ID; without a yellow letter or number there is none
  ready: boolean; // the child can see him and what he is talking about
  repeat: boolean; // after a lesson; a map opened normally says it only once
  /**
   * There when a game is due. After 8 seconds he offers it in place of the repeats, and then he is
   * quiet for this visit. Called when he begins to say it. What counts is what is here at that
   * moment; it may change or go away at any time.
   */
  offer?: () => void;
  /** How often the child has touched the map. Each touch starts the wait for the next line again. */
  taps?: number;
};

/**
 * All that Timo says on a map: he invites the child to the next letter or number, or to a game.
 * Tells whether he waves now.
 */
export function useInvitation(invitation: Invitation): boolean {
  const { visit, line, ready, repeat, offer, taps } = invitation;
  const open = useIsFocused();
  const away = useAway();
  const [waving, setWaving] = useState(false);
  const said = useRef<{ visit?: object; times: number; offered?: boolean }>({ times: 0 });
  const talking = useRef(false);
  const active = ready && open && !away;

  // On the way back the map still shows the visit before for a moment. Nothing is said for that one.
  const over = useRef<object>(undefined);
  useEffect(() => {
    if (!open) over.current = visit;
  }, [open, visit]);

  // Not an argument of the effect below: a new function must not start the wait again.
  const latestOffer = useRef(offer);
  useEffect(() => {
    latestOffer.current = offer;
  }, [offer]);

  useEffect(() => {
    if (!active || visit === over.current) return;
    if (said.current.visit !== visit) said.current = { visit, times: 0 };

    let waveOver: ReturnType<typeof setTimeout>;
    const speak = (time: number) => {
      const makeOffer = time === 1 ? latestOffer.current : undefined;
      if (time > 0 && !(repeat && line) && !makeOffer) return;
      said.current.times = time + 1;
      if (time > 0) {
        setWaving(true);
        waveOver = setTimeout(() => setWaving(false), WAVE_MS);
      }
      if (makeOffer) {
        said.current.offered = true;
        makeOffer();
      }
      const words = makeOffer ? 'offer-game' : line;
      if (words) {
        talking.current = true;
        sayAll([words]).then(() => (talking.current = false));
      }
      waitForNext();
    };
    // Goes on where it was when the child looked away or tapped, so it is never more than three.
    let timer: ReturnType<typeof setTimeout>;
    const waitForNext = () => {
      const { times, offered } = said.current;
      if (offered || times >= WAIT_MS.length) return;
      timer = setTimeout(() => speak(times), WAIT_MS[times]);
    };
    waitForNext();
    return () => {
      clearTimeout(timer);
      clearTimeout(waveOver);
      setWaving(false);
    };
  }, [active, visit, line, repeat, taps]);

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
