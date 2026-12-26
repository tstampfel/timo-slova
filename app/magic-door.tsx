import { useRouter } from 'expo-router';

import { letters } from '../content/letters';
import { robots } from '../content/robots';
import { words } from '../content/words';
import { listenWriteTask } from '../src/count/tasks';
import { type DoorGame, MagicDoorScreen } from '../src/door/MagicDoorScreen';
import { pickLettersToWrite } from '../src/engine/listenWrite';
import { doorSurprises, magicDoorOpen, pickSurprise } from '../src/engine/magicDoor';
import { useRounds } from '../src/games/useRounds';
import { finishGame } from '../src/storage/currentProgress';
import type { Progress, Word } from '../src/types';
import { canSay } from '../src/voice/canSay';

/** The game "Čarobna vrata": a code of three letters, then again or back to the page "Igre". */
export default function MagicDoorRoute() {
  const router = useRouter();
  const {
    tasks: [game],
    again,
  } = useRounds(pick);
  if (!game) return null; // until the progress is there, or the game is not open

  const leave = () => router.dismissTo('/letter-games');
  return (
    <MagicDoorScreen
      game={game}
      onDone={finishMagicDoor}
      onOut={remember}
      onAgain={again}
      onLeave={leave}
    />
  );
}

let last: string | undefined; // what came out last, while the app is open
const remember = ({ id }: Word) => {
  last = id;
};

function pick(progress: Progress): DoorGame[] {
  if (!magicDoorOpen(progress, letters, canSay)) return [];
  const tasks = pickLettersToWrite(progress, letters, canSay).map((glyph) => ({
    ...listenWriteTask(glyph),
    ask: 'door-code',
  }));
  return [{ tasks, surprise: pickSurprise(doorSurprises(progress, words, robots), last) }];
}
const finishMagicDoor = () => finishGame('magic-door');
