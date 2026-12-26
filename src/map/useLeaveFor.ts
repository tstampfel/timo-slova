import { type Href, useIsFocused, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { BackHandler } from 'react-native';

import { stop } from '../voice';

/** `leaveFor` opens one screen: after that the map takes no tap until it is shown again. */
export function useLeaveFor() {
  const router = useRouter();
  const focused = useIsFocused();
  const leaving = useRef(false); // something opens, but does not cover the map yet
  useEffect(() => {
    if (focused) leaving.current = false;
  }, [focused]);
  // Android back can close the new screen before it is drawn. Then `focused` never changes.
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      leaving.current = false;
      return false; // the navigation goes back
    });
    return () => back.remove();
  }, []);

  function leaveFor(href: Href): boolean {
    if (leaving.current) return false;
    leaving.current = true;
    stop(); // before the next screen talks
    router.navigate(href);
    return true;
  }
  return { leaving, leaveFor };
}
