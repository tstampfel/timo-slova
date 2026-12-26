import { useRouter } from 'expo-router';

import { letters } from '../content/letters';
import { jigsawOpen, jigsawRounds } from '../src/engine/jigsaw';
import { JigsawScreen } from '../src/jigsaw/JigsawScreen';
import { wordLine } from '../src/lesson/scene';
import { useMap } from '../src/map/useMap';
import { finishJigsaw } from '../src/storage/currentProgress';
import type { Glyph, Progress } from '../src/types';

/** The game "Slagalica": two puzzles, then again or back to the page "Igre". */
export default function JigsawRoute() {
  const router = useRouter();
  const game = useMap(toGame);
  if (!game?.open) return null;

  return (
    <JigsawScreen
      newGame={game.newGame}
      onFinished={finishJigsaw}
      onHome={() => router.dismissTo('/letter-games')}
    />
  );
}

const lineOf = ({ words }: Glyph) => wordLine(words[0]);

const toGame = (progress: Progress) => ({
  open: jigsawOpen(progress, letters),
  newGame: (played: string[]) => jigsawRounds(progress, letters, lineOf, played),
});
