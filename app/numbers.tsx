import { Link } from 'expo-router';
import { View } from 'react-native';

import { numbers } from '../content/numbers';
import { MapPlaceholder } from '../src/ui/MapPlaceholder';

export default function NumbersScreen() {
  return (
    <>
      <MapPlaceholder text="Ovdje uskoro stižu brojevi!" />
      {/* TEMPORARY way in to the counting screen, until #21 and #23 lead there. */}
      <View
        style={{ position: 'absolute', bottom: 160, alignSelf: 'center', flexDirection: 'row' }}
      >
        {numbers.map(({ value }) => (
          <Link key={value} href={`/count/${value}`} style={{ padding: 24, fontSize: 40 }}>
            {value}
          </Link>
        ))}
      </View>
    </>
  );
}
