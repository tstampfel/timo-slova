import { TemporaryLessonLinks } from '../src/lesson/TemporaryLessonLinks';
import { MapPlaceholder } from '../src/ui/MapPlaceholder';

export default function LettersScreen() {
  return (
    <>
      <MapPlaceholder text="Ovdje uskoro stižu slova!" />
      {/* TEMPORARY: removed with the map (#13). */}
      <TemporaryLessonLinks />
    </>
  );
}
