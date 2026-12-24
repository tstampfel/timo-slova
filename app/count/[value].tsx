import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';

import { numbers } from '../../content/numbers';
import { CountingScreen } from '../../src/count/CountingScreen';

/** /count/3 counts three cogs. */
export default function CountRoute() {
  const { value } = useLocalSearchParams<{ value: string }>();
  const router = useRouter();
  const number = numbers.find((lesson) => String(lesson.value) === value);

  if (!number) return <Redirect href="/" />;
  return (
    <CountingScreen
      key={number.value}
      value={number.value}
      onHome={() => router.dismissTo('/')} // the numbers map, once #21 has built it
    />
  );
}
