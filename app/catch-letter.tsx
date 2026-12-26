import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { letters } from '../content/letters';
import { CatchLetterScreen } from '../src/catch/CatchLetterScreen';
import { catchLetterOpen, catchRounds } from '../src/engine/catchLetter';
import { currentProgress, finishGame } from '../src/storage/currentProgress';
import type { Progress } from '../src/types';
import { canSay } from '../src/voice/canSay';

/** The game "Ulovi slovo!". Until the page "Igre" is there, its house leads to the letters map. */
export default function CatchLetterRoute() {
  const router = useRouter();
  const [progress, setProgress] = useState<Progress>();
  useEffect(() => {
    currentProgress().then(setProgress);
  }, []);
  if (!progress || !catchLetterOpen(progress, letters, canSay)) return null;

  return (
    <CatchLetterScreen
      newGame={() => catchRounds(progress, letters, canSay)}
      onDone={finishCatchLetter}
      onHome={() => router.dismissTo('/letters')}
    />
  );
}

const finishCatchLetter = () => finishGame('catch-letter');
