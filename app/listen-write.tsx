import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { letters } from '../content/letters';
import { ListenWriteScreen } from '../src/count/ListenWriteScreen';
import { pickLettersToWrite } from '../src/engine/listenWrite';
import { currentProgress, finishGame } from '../src/storage/currentProgress';
import type { Glyph } from '../src/types';
import { canSay } from '../src/voice/canSay';

/** The game "Slušaj i napiši": three letters, then back to the map. */
export default function ListenWriteRoute() {
  const router = useRouter();
  const [rounds, setRounds] = useState<Glyph[]>([]);
  useEffect(() => {
    currentProgress().then((now) => setRounds(pickLettersToWrite(now, letters, canSay)));
  }, []);
  if (rounds.length === 0) return null; // only until the progress is there

  const toMap = () => router.dismissTo('/letters');
  return (
    <ListenWriteScreen rounds={rounds} onDone={finishListenWrite} onNext={toMap} onHome={toMap} />
  );
}

const finishListenWrite = () => finishGame('listen-write');
