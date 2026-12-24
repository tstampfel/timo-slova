import { useLocalSearchParams } from 'expo-router';

import { MapPlaceholder } from '../src/ui/MapPlaceholder';

/** TEMPORARY: stands in for the lesson until #10 is merged. */
export default function LessonSoonScreen() {
  const { letter } = useLocalSearchParams<{ letter: string }>();
  return <MapPlaceholder text={`Ovdje uskoro stiže slovo ${letter}!`} />;
}
