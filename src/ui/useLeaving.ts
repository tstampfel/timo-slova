import { useEffect, useState } from 'react';
import { BackHandler } from 'react-native';

/**
 * Tells that the screen closes, by a button made with `go` or by Android back. It may still be
 * seen for a moment then, but without confetti.
 */
export function useLeaving() {
  const [leaving, setLeaving] = useState(false);
  const go = (away: () => void) => () => {
    setLeaving(true);
    away();
  };
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      setLeaving(true);
      return false; // the navigation closes the screen
    });
    return () => back.remove();
  }, []);
  return { leaving, go };
}
