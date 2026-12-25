import { useRouter } from 'expo-router';
import { useState } from 'react';

import { WhichMissingScreen } from '../src/count/WhichMissingScreen';
import { pickRows } from '../src/engine/whichMissing';
import { finishGame } from '../src/storage/currentProgress';

/** The game "Koji nedostaje?": three rows, then back to the map. */
export default function WhichMissingRoute() {
  const router = useRouter();
  const [rows] = useState(() => pickRows());
  const toMap = () => router.dismissTo('/numbers');
  return (
    <WhichMissingScreen rows={rows} onDone={finishWhichMissing} onNext={toMap} onHome={toMap} />
  );
}

const finishWhichMissing = () => finishGame('which-missing');
