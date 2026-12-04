import { File, Paths } from 'expo-file-system';
import { usePathname, useSegments } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Image, Modal, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { captureScreen } from 'react-native-view-shot';

import appJson from '../../app.json';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Screen } from '../components/Screen';
import { colors, radius, space, tapTarget, type } from '../theme';
import { feedbackOn } from './gate';
import { type FeedbackNote, packFeedback, screenOf } from './pack';

// The test versions' Feedback button (D-50), on every screen, over the app. A tester writes a
// note about the screen they're on; the screen's name goes with it by itself, and a picture of the screen
// too unless they leave it out. Send packs every saved note into one file and opens the phone's share
// menu, so they can email it to themselves. Nothing is sent by the app, and it never shows in a store
// version (gate.ts). The web build uses FeedbackLayer.web.tsx, which shows nothing.

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const notesLabel = (n: number) => `${n} ${n === 1 ? 'note' : 'notes'}`;
const buttonLabel = (n: number) => (n ? `Feedback (${n})` : 'Feedback');

export function FeedbackLayer() {
  const pathname = usePathname();
  const segments = useSegments();
  const insets = useSafeAreaInsets();
  const [notes, setNotes] = useState<FeedbackNote[]>([]);
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [here, setHere] = useState(() => screenOf(pathname, segments));
  const [draft, setDraft] = useState('');
  const [captured, setCaptured] = useState<string | null>(null);
  const [shot, setShot] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [shared, setShared] = useState(false);

  if (!feedbackOn()) return null;

  // The picture is taken before the form opens, with the button hidden, so it shows the screen as it was.
  const start = async () => {
    setHere(screenOf(pathname, segments));
    setStatus('');
    setHidden(true);
    await wait(150);
    let picture: string | null = null;
    try {
      picture = `data:image/jpeg;base64,${await captureScreen({ format: 'jpg', quality: 0.6, result: 'base64' })}`;
    } catch {
      picture = null;
    }
    setHidden(false);
    setCaptured(picture);
    setShot(picture);
    setOpen(true);
  };

  const current = (): FeedbackNote | null =>
    draft.trim() || shot ? { ...here, at: new Date().toISOString(), text: draft.trim(), screenshot: shot } : null;

  const save = () => {
    const note = current();
    if (!note) {
      setStatus('Write a note first, or add the screenshot.');
      return;
    }
    setNotes((list) => [...list, note]);
    setDraft('');
    setShared(false);
    setOpen(false);
  };

  const send = async () => {
    const note = current();
    const all = note ? [...notes, note] : notes;
    if (!all.length) {
      setStatus('Write a note first, or add the screenshot.');
      return;
    }
    if (note) {
      setNotes(all);
      setDraft('');
      setShot(null);
    }
    try {
      if (!(await Sharing.isAvailableAsync())) {
        setStatus("This phone can't share a file from here.");
        return;
      }
      const app = { name: appJson.expo.name, slug: appJson.expo.slug, version: appJson.expo.version, platform: Platform.OS, os: String(Platform.Version) };
      const { name, text } = packFeedback(app, all, new Date());
      const file = new File(Paths.cache, name);
      file.create({ overwrite: true });
      await file.write(text);
      await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json', dialogTitle: 'Send your feedback' });
      setShared(true);
      setStatus(`${notesLabel(all.length)} in one file. Email it to yourself; to add a photo from your phone, attach it to that email.`);
    } catch {
      setStatus("The file couldn't be made. Try again, or say your notes in the chat.");
    }
  };

  // The saved notes, and the one being written if it has words or the screenshot.
  const sendCount = notes.length + (draft.trim() || shot ? 1 : 0);

  const clear = () => {
    setNotes([]);
    setShared(false);
    setStatus('');
    setOpen(false);
  };

  return (
    <>
      {hidden || open ? null : (
        <View pointerEvents="box-none" style={{ position: 'absolute', right: space(4), bottom: insets.bottom + tapTarget + space(6) }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={buttonLabel(notes.length)}
            onPress={start}
            style={({ pressed }) => ({
              minHeight: tapTarget,
              minWidth: tapTarget,
              paddingHorizontal: space(4),
              borderRadius: radius,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: colors.accentSoft,
              opacity: pressed ? 0.85 : 1,
            })}
          >
            <Text style={{ color: colors.accent, fontSize: type.tag.size, fontWeight: type.tag.weight }}>
              {buttonLabel(notes.length)}
            </Text>
          </Pressable>
        </View>
      )}
      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <Screen>
          <AppText variant="title">Feedback</AppText>
          <AppText muted>{`About the screen ${here.screen}`}</AppText>
          <TextInput
            accessibilityLabel="Your note"
            placeholder="What did you notice? What did you expect?"
            placeholderTextColor={colors.muted}
            multiline
            value={draft}
            onChangeText={setDraft}
            style={{
              minHeight: tapTarget * 3,
              borderRadius: radius,
              backgroundColor: colors.surface,
              color: colors.ink,
              padding: space(3),
              fontSize: type.body.size,
              textAlignVertical: 'top',
            }}
          />
          {shot ? (
            <Card>
              <Image accessibilityLabel="Screenshot of this screen" source={{ uri: shot }} resizeMode="contain" style={{ width: '100%', height: tapTarget * 6, borderRadius: radius }} />
              <Button label="Leave the screenshot out" kind="secondary" onPress={() => setShot(null)} />
            </Card>
          ) : captured ? (
            <Button label="Add the screenshot" kind="secondary" onPress={() => setShot(captured)} />
          ) : null}
          <Button label="Save note" onPress={save} />
          {sendCount ? <Button label={`Send ${notesLabel(sendCount)}`} kind="secondary" onPress={send} /> : null}
          {status ? <AppText muted>{status}</AppText> : null}
          {shared ? <Button label="Clear the sent notes" kind="secondary" onPress={clear} /> : null}
          <Button label="Close" kind="secondary" onPress={() => setOpen(false)} />
        </Screen>
      </Modal>
    </>
  );
}
