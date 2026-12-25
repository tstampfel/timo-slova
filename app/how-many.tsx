import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { HowManyScreen } from '../src/count/HowManyScreen';
import { pickRounds } from '../src/engine/howMany';
import { currentProgress, finishGame } from '../src/storage/currentProgress';

/** The game "Koliko ih je?": a few rounds, then back to the map. */
export default function HowManyRoute() {
  const router = useRouter();
  const [rounds, setRounds] = useState<number[]>([]);
  useEffect(() => {
    currentProgress().then(({ numbers }) => setRounds(pickRounds(numbers)));
  }, []);
  if (rounds.length === 0) return null; // only until the progress is there

  const toMap = () => router.dismissTo('/numbers');
  return <HowManyScreen rounds={rounds} onDone={finishHowMany} onNext={toMap} onHome={toMap} />;
}

const finishHowMany = () => finishGame('how-many');
