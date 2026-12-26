import { useEffect, useState } from 'react';

import {
  isAllPlaced,
  type JigsawGame,
  type JigsawRound,
  type Landing,
  leaveJigsaw,
  letGo,
  nextJigsaw,
  remindJigsaw,
  sayJigsawAgain,
  startJigsaw,
  takePiece,
} from '../engine/jigsaw';
import { SETTLE_MS } from '../ui/useJustOpened';
import { sayAll, stop } from '../voice';
import { afterSpeech } from '../voice/afterSpeech';
import { useAway } from '../voice/useAway';

const REMIND_MS = 8000; // without a touch, after Timo has finished talking

/** `played` has the letters of all games before in this visit. */
export type NewGame = (played: string[]) => JigsawRound[];

/** Runs a game: says its lines, and asks once more when the child waits. */
export function usePuzzling(newGame: NewGame) {
  const [game, setGame] = useState<JigsawGame>(() => startJigsaw(newGame([])));
  const [played, setPlayed] = useState<string[]>([]); // before this game
  const { say, rounds } = game;
  const round = rounds[game.at];
  const done = isAllPlaced(game);

  // The second tap of a double tap on "Dalje" lands on the pieces. A touch that begins now never
  // takes one, so this is a state and not useJustOpened.
  const [settled, setSettled] = useState<JigsawRound>();
  useEffect(() => {
    const moment = setTimeout(() => setSettled(round), SETTLE_MS);
    return () => clearTimeout(moment);
  }, [round]);

  const [asked, setAsked] = useState<JigsawRound>(); // its question was heard
  const [heard, setHeard] = useState<string[]>(); // the last list that is over
  const [told, setTold] = useState<JigsawRound>(); // done, and its word was heard

  // In the background, so that the child comes back to the question or to the finished picture.
  const away = useAway();
  const [wasAway, setWasAway] = useState(away);
  if (away !== wasAway) {
    setWasAway(away);
    if (away) setGame(leaveJigsaw);
    if (away && done) setTold(round);
  }

  useEffect(() => {
    if (away) return;
    const said = sayAll(say);
    let waiting = true;
    said.then(() => waiting && setHeard(say)); // a short line can be over before afterSpeech sees it
    const cancel = afterSpeech(said, () => {
      setHeard(say);
      setAsked(round);
      if (done) setTold(round);
    });
    return () => {
      waiting = false;
      cancel();
      stop();
      setHeard(undefined);
    };
  }, [say, round, done, away]);

  const quiet = heard === say;
  useEffect(() => {
    if (!quiet || away) return;
    // Every touch makes a new game, so the wait starts again.
    const timer = setTimeout(
      () => setGame((now) => (now === game ? remindJigsaw(now) : now)),
      REMIND_MS,
    );
    return () => clearTimeout(timer);
  }, [quiet, away, game]);

  // A tap counts only for the game that was seen, so of two fast ones only the first does.
  const change = (to: (now: JigsawGame) => JigsawGame) =>
    setGame((now) => (now === game ? to(now) : now));
  return {
    game,
    round,
    done,
    away,
    open: settled === round && !away,
    asked: asked === round,
    ready: told === round, // for the next puzzle or another game
    // The hand calls these from the UI thread, maybe two before React renders.
    take: (piece: number) =>
      setGame((now) => (sameRound(now, round) ? takePiece(now, piece) : now)),
    letGo: (piece: number, how: Landing) =>
      setGame((now) => (sameRound(now, round) ? letGo(now, piece, how) : now)),
    repeat: () => quiet && change(sayJigsawAgain), // not while he speaks
    next: () => change(nextJigsaw),
    again: () => {
      const before = [...played, ...rounds.map(({ letter }) => letter.id)];
      setPlayed(before);
      change(() => startJigsaw(newGame(before)));
    },
  };
}

const sameRound = ({ rounds, at }: JigsawGame, round: JigsawRound) => rounds[at] === round;
