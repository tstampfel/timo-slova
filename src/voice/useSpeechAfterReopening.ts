import { reloadAppAsync } from 'expo';
import { useEffect } from 'react';

let opened = false; // in this run of the JavaScript

/**
 * For the root of the app. Android back on the start screen closes the app but can keep its
 * process. expo-speech has then shut its engine down for good, and every unrecorded line would be
 * silent. So when the app opens again in the same run, everything starts fresh. The child sees the
 * start screen either way. Home and screen off do not close the app, so they never get here.
 */
export function useSpeechAfterReopening() {
  useEffect(() => {
    if (opened) reloadAppAsync('Opened again').catch(() => {});
    opened = true;
  }, []);
}
