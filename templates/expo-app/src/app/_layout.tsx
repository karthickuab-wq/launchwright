import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { FeedbackLayer } from '../feedback/FeedbackLayer';

// FeedbackLayer is the test versions' Feedback button over every screen; it shows nothing in a store
// version or on the web (src/feedback).
export default function RootLayout() {
  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }} />
      <FeedbackLayer />
    </>
  );
}
