import { useState } from 'react';

import { dueGame, finishedIn, type Game, openGames, type Section } from '../games/games';
import { gameOffered } from '../storage/currentProgress';
import type { Progress } from '../types';
import { useMap } from './useMap';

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

export type GameOffer = {
  anyOpen: boolean; // one of the games of this map
  offered?: Game; // from the moment Timo offers it until the next visit
  makeOffer?: () => void; // only when a game is due
};

/**
 * The games on a map. When Timo offers the one that is due is decided in useInvitation. It counts
 * as made then, so the next one is due after two more letters or numbers.
 */
export function useGameOffer(section: Section): GameOffer {
  const visit = useMap(MAPS[section]);
  const [made, setMade] = useState<{ visit: object; game: Game }>();
  if (!visit) return { anyOpen: false };

  const { anyOpen, due, finished } = visit;
  return {
    anyOpen,
    offered: made?.visit === visit ? made.game : undefined,
    makeOffer:
      due &&
      (() => {
        setMade({ visit, game: due });
        gameOffered(section, { at: finished, game: due.id });
      }),
  };
}
