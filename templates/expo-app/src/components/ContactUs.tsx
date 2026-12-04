import { Linking } from 'react-native';

import { appName, supportEmail } from '../config';
import { AppText } from './AppText';
import { Button } from './Button';

// "Contact us": opens an email to the app's support address (app.json, expo.extra.supportEmail) in the
// phone's own mail app. No form, no server, and nothing sent by the app. Every version has it, store
// versions included, in the app's settings or More screen; the test versions' Feedback button is something
// else (src/feedback, Android test version only).
export function ContactUs() {
  const open = () => {
    Linking.openURL(`mailto:${supportEmail}?subject=${encodeURIComponent(appName)}`).catch(() => undefined);
  };
  return (
    <>
      <Button label="Contact us" kind="secondary" onPress={open} />
      <AppText muted variant="small">{`Or write to ${supportEmail}`}</AppText>
    </>
  );
}
