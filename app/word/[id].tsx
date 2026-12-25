import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';

import { words } from '../../content/words';
import { WordScreen } from '../../src/word/WordScreen';

/** /word/TATA. Both ways out lead to the letters map, or with `from=album` to the album. */
export default function WordRoute() {
  const { id, from } = useLocalSearchParams<{ id: string; from?: 'album' }>();
  const router = useRouter();
  const word = words.find((one) => one.id === id);
  if (!word) return <Redirect href="/" />;
  const leave = () => router.dismissTo(from === 'album' ? '/words' : '/letters');
  return <WordScreen key={word.id} word={word} onLeave={leave} />;
}
