import { NavigationBar } from 'expo-navigation-bar';
import { Stack } from 'expo-router';
import { StatusBar } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { useSpeechAfterReopening } from '../src/voice/useSpeechAfterReopening';

export default function RootLayout() {
  useSpeechAfterReopening();
  return (
    <GestureHandlerRootView>
      {/* Not the Stack's statusBarHidden: with that, one swipe from the top edge opens the notifications. */}
      <StatusBar hidden />
      {/* A swipe from the edge shows it for a moment, over the app. */}
      <NavigationBar hidden />
      <Stack screenOptions={{ headerShown: false }} />
    </GestureHandlerRootView>
  );
}
