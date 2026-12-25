import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/** True while the app is in the background or the screen is off. */
export function useAway(): boolean {
  const [away, setAway] = useState(false);
  useEffect(() => {
    const change = AppState.addEventListener('change', (state) => setAway(state === 'background'));
    return () => change.remove();
  }, []);
  return away;
}
