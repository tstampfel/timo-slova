import { useEffect, useState } from 'react';

import {
  type HungryGame,
  type HungryRound,
  isFed,
  isGameOver,
  leaveHungry,
  nextHungryRound,
  sayQuestion,
  startHungry,
  tapFood,
} from '../engine/hungryRobot';
import { sayAll, stop } from '../voice';
import { afterSpeech } from '../voice/afterSpeech';
import { useAway } from '../voice/useAway';
import { EAT_MS } from './motion';

/** Runs a game: says its lines, and goes to the next round when the robot has eaten. */
export function useFeeding(newGame: () => HungryRound[]) {
  const [game, setGame] = useState<HungryGame>(() => startHungry(newGame()));
  const { say, rounds, tapped } = game;
  const round = rounds[game.at];
  const fed = isFed(game);
  const over = isGameOver(game);

  // Nobody can tap before the question was heard. That also keeps out the late taps of the round
  // or the screen before. Once heard, the pictures stay open.
  const [asked, setAsked] = useState<HungryRound>();
  const [named, setNamed] = useState<string[]>(); // the first of these lines is said
  const [heard, setHeard] = useState<string[]>(); // all of them, or there is no voice
  const [finished, setFinished] = useState<HungryRound[]>(); // the game that is over
  const ready = finished === rounds; // for another game; there is nothing more to say

  // In the background, so that the child comes back to a question or to the end of the game.
  const away = useAway();
  const [wasAway, setWasAway] = useState(away);
  if (away !== wasAway) {
    setWasAway(away);
    if (away && over) setFinished(rounds);
    else if (away) setGame(leaveHungry);
  }

  useEffect(() => {
    if (away || ready) return;
    let lines = 0;
    let eatenAt: number | undefined;
    let rest: ReturnType<typeof setTimeout> | undefined;
    const wordIsOver = () => {
      eatenAt ??= performance.now() + EAT_MS;
      setNamed(say);
      return eatenAt;
    };
    const said = sayAll(say, () => {
      if (lines++ === 1) wordIsOver();
    });
    let waiting = true;
    said.then(() => waiting && setHeard(say)); // a short line can be over before afterSpeech sees it
    const cancel = afterSpeech(said, () => {
      setHeard(say);
      setAsked(round);
      const eaten = wordIsOver(); // also when a silent voice still holds up the word
      if (!fed) return;
      const goOn = () => (over ? setFinished(rounds) : setGame(nextHungryRound));
      rest = setTimeout(goOn, eaten - performance.now()); // also the end of his laugh
    });
    return () => {
      waiting = false;
      clearTimeout(rest);
      cancel();
      stop();
      setNamed(undefined);
      setHeard(undefined);
    };
  }, [say, round, rounds, fed, over, ready, away]);

  const open = asked === round;
  const wordSaid = tapped !== undefined && named === say;
  // A tapped picture says its word first, and until then no other takes a tap.
  const mayTap = open && (tapped === undefined || wordSaid);
  // A tap counts only for the game that was seen, so of two fast ones only the first does.
  const change = (to: (now: HungryGame) => HungryGame) =>
    setGame((now) => (now === game ? to(now) : now));
  return {
    game,
    open,
    ready,
    eating: fed && wordSaid,
    missed: !fed && wordSaid,
    tap: (place: number) => mayTap && change((now) => tapFood(now, place)),
    repeat: () => open && heard === say && change(sayQuestion), // not while he speaks
    again: () => ready && change(() => startHungry(newGame())),
  };
}
