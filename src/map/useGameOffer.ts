import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';

import { dueGame, finishedIn, type Game, openGames, type Section } from '../games/games';
import { gameOffered } from '../storage/currentProgress';
import type { Progress } from '../types';
import { sayAll, stop } from '../voice';
import { useAway } from '../voice/useAway';
import { useMap } from './useMap';

/** Without a tap for so long, Timo speaks once more. */
const QUIET_MS = 8000;

const MAPS = {
  letters: (progress: Progress) => gamesOnMap('letters', progress),
  numbers: (progress: Progress) => gamesOnMap('numbers', progress),
};

function gamesOnMap(section: Section, progress: Progress) {
  return {
    anyOpen: openGames(section, progress).length > 0,
    due: dueGame(section, progress),
    finished: finishedIn(section, progress),
  };
}

/**
 * The games on a map: whether one is open, and the one Timo offers in this visit. "Idemo se
 * igrati!" is said only here, once in a visit, and `offer` is there from that moment on. It counts
 * as made then, so the next one is due after two more letters or numbers.
 */
export function useGameOffer(section: Section) {
  const map = useMap(MAPS[section]);
  const focused = useIsFocused();
  const away = useAway();
  const [offer, setOffer] = useState<Game>();

  useEffect(() => {
    if (focused) return () => setOffer(undefined); // the visit is over
  }, [focused]);

  const due = focused && !away && !offer ? map?.due : undefined;
  const finished = map?.finished ?? 0;
  useEffect(() => {
    if (!due) return;
    const quiet = setTimeout(() => {
      setOffer(due);
      sayAll(['offer-game']);
      gameOffered(section, { at: finished, game: due.id });
    }, QUIET_MS);
    return () => clearTimeout(quiet);
  }, [due, finished, section]);

  useEffect(() => {
    if (offer && away) stop(); // he may still be speaking
  }, [offer, away]);

  return { anyOpen: map?.anyOpen ?? false, offer };
}
