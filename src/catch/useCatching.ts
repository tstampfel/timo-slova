import { useEffect, useState } from 'react';

import {
  type CatchGame,
  type CatchRound,
  isOver,
  nextCatchRound,
  sayAgain,
  startCatching,
  tapBalloon,
} from '../engine/catchLetter';
import { sayAll, stop } from '../voice';
import { afterSpeech } from '../voice/afterSpeech';
import { useAway } from '../voice/useAway';

/** Runs a game: says its lines, and goes to the next round when Timo has praised. */
export function useCatching(newGame: () => CatchRound[]) {
  const [game, setGame] = useState<CatchGame>(() => startCatching(newGame()));
  const { say, tapped } = game;
  const { rounds } = game;
  const round = rounds[game.at];
  const over = isOver(game);
  const away = useAway();

  // The sound is the question itself, so nobody can tap before it was heard. That also keeps out
  // the late taps of the round or the screen before. Once heard, the balloons stay open.
  const [asked, setAsked] = useState<CatchRound>();
  const [first, setFirst] = useState<string[]>(); // the first of the last lines is said
  const [ended, setEnded] = useState<string[]>(); // the last lines that are said
  const [heard, setHeard] = useState<string[]>(); // the same, or there is no voice: see afterSpeech
  const [finished, setFinished] = useState<CatchRound[]>(); // the game whose end was heard
  const ready = finished === rounds; // for another game; Timo has nothing more to say
  useEffect(() => {
    if (away || ready) return; // said again when the child comes back
    let lines = 0;
    const said = sayAll(say, () => lines++ > 0 && setFirst(say));
    let waiting = true;
    said.then(() => waiting && setEnded(say));
    const cancel = afterSpeech(said, () => {
      setHeard(say);
      setAsked(round);
      if (over) setFinished(rounds);
      setGame(nextCatchRound);
    });
    return () => {
      waiting = false;
      cancel();
      stop();
      setFirst(undefined);
      setEnded(undefined); // the same lines may be said again
      setHeard(undefined);
    };
  }, [say, round, rounds, over, ready, away]);

  const open = asked === round;
  // Not by `heard` alone: a short recording can be over before it.
  const quiet = ended === say || heard === say;
  // Every balloon says its sound, and until that is over the others take no tap.
  const mayTap = open && (tapped === undefined || first === say || quiet);
  // A tap counts only for the game that was seen, so of two fast ones only the first does.
  const change = (to: (now: CatchGame) => CatchGame) =>
    setGame((now) => (now === game ? to(now) : now));
  return {
    game,
    open,
    ready,
    tap: (balloon: number) => mayTap && change((now) => tapBalloon(now, balloon)),
    repeat: () => open && quiet && change(sayAgain), // not while he speaks
    again: () => ready && change(() => startCatching(newGame())),
  };
}
