import { useEffect, useState } from 'react';

import {
  askAgain,
  askByItself,
  type BuildGame,
  type BuildRound,
  leaveBuilding,
  nextBuildRound,
  soundOut,
  startBuilding,
  tapCard,
  waitBeforeAsking,
} from '../engine/buildWord';
import { sayAll, stop } from '../voice';
import { afterSpeech } from '../voice/afterSpeech';
import { useAway } from '../voice/useAway';
import { FLY_MS } from './BuildCard';

/** `last` has the IDs of the words of the game before. */
export type NewGame = (last: string[]) => BuildRound[];

/** Runs a game until a word is finished: says its lines, and asks when the child waits. */
export function useBuilding(newGame: NewGame) {
  const [game, setGame] = useState<BuildGame>(() => startBuilding(newGame([])));
  const { say, rounds, tapped, sounding } = game;
  const round = rounds[game.at];

  // Nobody can tap before the first question was heard. That also keeps out the late taps of the
  // screen before. Once heard, the cards stay open.
  const [asked, setAsked] = useState<BuildRound>();
  const [landed, setLanded] = useState<string[]>(); // the first of these lines is said
  const [heard, setHeard] = useState<string[]>(); // all of them, or there is no voice

  // Only when the child is back: a word that sounds out must not begin in the background.
  const away = useAway();
  const [wasAway, setWasAway] = useState(away);
  if (away !== wasAway) {
    setWasAway(away);
    if (!away) setGame(leaveBuilding);
  }

  useEffect(() => {
    if (away || sounding) return;
    let waiting = true;
    let lines = 0;
    let soundIsOver = () => {};
    const sound = new Promise<void>((resolve) => {
      soundIsOver = resolve;
    });
    // Also without a recording a card takes this long, so a double tap is not two misses.
    let flight: ReturnType<typeof setTimeout> | undefined;
    const flown = new Promise<void>((resolve) => {
      flight = setTimeout(resolve, FLY_MS);
    });
    Promise.all([sound, flown]).then(() => {
      if (!waiting) return;
      setLanded(say);
      setGame(soundOut);
    });
    const said = sayAll(say, () => {
      if (lines++ === 1) soundIsOver();
    });
    said.then(() => {
      soundIsOver();
      if (waiting) setHeard(say); // a short line can be over before afterSpeech sees it
    });
    const cancel = afterSpeech(said, () => {
      soundIsOver(); // also when a silent voice still holds it up
      setHeard(say);
      setAsked(round);
    });
    return () => {
      waiting = false;
      clearTimeout(flight);
      cancel();
      stop();
      setLanded(undefined);
      setHeard(undefined);
    };
  }, [say, round, sounding, away]);

  const open = asked === round;
  const quiet = open && heard === say && !sounding;
  const wait = waitBeforeAsking(game);
  useEffect(() => {
    if (!quiet || away || wait === undefined) return;
    const ask = () => setGame((now) => (now.say === say ? askByItself(now) : now));
    const timer = setTimeout(ask, wait);
    return () => clearTimeout(timer);
  }, [quiet, away, wait, say]);

  // A tapped card says its sound first, and until then no other takes a tap.
  const mayTap = open && (tapped === undefined || landed === say);
  // A tap counts only for the game that was seen, so of two fast ones only the first does.
  const change = (to: (now: BuildGame) => BuildGame) =>
    setGame((now) => (now === game ? to(now) : now));
  return {
    game,
    open,
    tap: (card: number) => mayTap && change((now) => tapCard(now, card)),
    repeat: () => quiet && change(askAgain), // not while he speaks
    next: () => change(nextBuildRound),
    again: () => change(() => startBuilding(newGame(rounds.map(({ word }) => word.id)))),
  };
}
