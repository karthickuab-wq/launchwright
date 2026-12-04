import * as Updates from 'expo-updates';

// The Feedback button shows only in test versions that are built as test versions: the Android test
// version, the one build that listens on the "preview" update channel (eas.json, D-38), quick updates
// included. Store versions listen on "production" (with updates off), and so does the iPhone TestFlight
// version, which is built as a store version; Expo Go, the web build and the tests have no channel. So the
// button never shows in a store version. The starter check keeps this line exactly as it is.
export const feedbackOn = (): boolean => Updates.channel === 'preview';
