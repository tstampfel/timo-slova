import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useRef } from 'react';

import { letters } from '../../content/letters';
import { digits } from '../../content/numbers';
import { BridgeScreen } from '../../src/bridge/BridgeScreen';
import { bridgeTask } from '../../src/bridge/bridgeTask';
import { type Bridge, nextBridge } from '../../src/engine/bridge';
import { useRounds } from '../../src/games/useRounds';
import { lettersMap, WORLDS } from '../../src/map/lettersMap';
import { useMap } from '../../src/map/useMap';
import { finishGame } from '../../src/storage/currentProgress';
import type { Progress } from '../../src/types';

/** The game "Most za Timu", with letters or with numbers. Then again or back to the page "Igre". */
export default function BridgeRoute() {
  const router = useRouter();
  const { section } = useLocalSearchParams<{ section: string }>();
  const { id, glyphs, toWorld, finish, page } = section === 'numbers' ? NUMBERS : LETTERS;
  const bridge = useRef<Bridge>(undefined); // only while the game is open: a new visit starts anew
  const pick = useCallback(
    (progress: Progress) => {
      bridge.current = nextBridge(id, progress, bridge.current);
      return bridge.current.glyphs.map((one) => bridgeTask(glyphs.find((g) => g.id === one)!));
    },
    [id, glyphs],
  );
  const { tasks, again } = useRounds(pick);
  const world = useMap(toWorld);
  if (tasks.length === 0 || !world) return null; // only until the progress is there

  const leave = () => router.dismissTo(page);
  return (
    <BridgeScreen tasks={tasks} world={world} onDone={finish} onAgain={again} onLeave={leave} />
  );
}

const available = letters.map(({ id }) => id);

const LETTERS = {
  id: 'letters',
  glyphs: letters,
  toWorld: (progress: Progress) => lettersMap(progress, available).world,
  finish: () => finishGame('bridge-letters'),
  page: '/letter-games',
} as const;

const NUMBERS = {
  id: 'numbers',
  glyphs: digits,
  toWorld: () => WORLDS[0],
  finish: () => finishGame('bridge-numbers'),
  page: '/number-games',
} as const;
