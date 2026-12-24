import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';

import { numbers } from '../../content/numbers';
import { NumberLessonScreen } from '../../src/count/NumberLessonScreen';

/** /number/3 writes and counts 3. `rest` are the numbers that follow in the same session. */
export default function NumberRoute() {
  const { value, rest } = useLocalSearchParams<{ value: string; rest?: string }>();
  const router = useRouter();
  const number = numbers.find((lesson) => String(lesson.value) === value);
  if (!number) return <Redirect href="/" />;

  const toMap = () => router.dismissTo('/numbers');
  function playNext() {
    const [next, ...later] = rest!.split(',');
    router.setParams({ value: next, rest: later.join() });
  }

  return (
    <NumberLessonScreen
      key={number.value}
      number={number}
      onNext={rest ? playNext : toMap}
      onHome={toMap}
    />
  );
}
