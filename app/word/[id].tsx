import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';

import { words } from '../../content/words';
import { WordScreen } from '../../src/word/WordScreen';

/** /word/TATA. Both ways out lead to the letters map. */
export default function WordRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const word = words.find((one) => one.id === id);
  if (!word) return <Redirect href="/" />;
  return <WordScreen key={word.id} word={word} onLeave={() => router.dismissTo('/letters')} />;
}
