import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { HowManyScreen } from '../src/count/HowManyScreen';
import { pickRounds } from '../src/engine/howMany';
import { currentProgress, finishGame } from '../src/storage/currentProgress';

/** The game "Koliko ih je?": a few rounds, then back to the map. */
export default function HowManyRoute() {
  const router = useRouter();
  const [rounds, setRounds] = useState<number[]>([]);
  const [round, setRound] = useState(0);
  useEffect(() => {
    currentProgress().then(({ numbers }) => setRounds(pickRounds(numbers)));
  }, []);
  if (rounds.length === 0) return null; // only until the progress is there

  const toMap = () => router.dismissTo('/numbers');
  const last = round === rounds.length - 1;
  return (
    <HowManyScreen
      key={round}
      value={rounds[round]}
      onDone={last ? finishHowMany : undefined}
      onNext={last ? toMap : () => setRound(round + 1)}
      onHome={toMap}
    />
  );
}

const finishHowMany = () => finishGame('how-many');
