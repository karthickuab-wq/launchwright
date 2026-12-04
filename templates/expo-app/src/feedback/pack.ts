// What the Feedback form sends: one file with every note, each with the screen it was written on. Plain
// data, no server and no network call: the tester sends the file from the phone's share menu, usually by
// email to themselves. The notes are the tester's own words, kept as typed.

export const FEEDBACK_KIND = 'launchwright-feedback';

export type FeedbackNote = {
  // The screen's address in the app, such as /more, and its file under src/app, such as (tabs)/more.
  screen: string;
  route: string;
  // When the note was saved, as an ISO time.
  at: string;
  text: string;
  // A picture of the screen as a data: address (JPEG), or null.
  screenshot: string | null;
};

export type FeedbackApp = { name: string; slug: string; version: string; platform: string; os: string };

// The screen a note belongs to, from Expo Router's address and segments. Every note gets one.
export function screenOf(pathname: string | null | undefined, segments: readonly string[]): { screen: string; route: string } {
  const path = (pathname ?? '').trim();
  return {
    screen: path.startsWith('/') ? path : `/${path}`,
    route: segments.length ? segments.join('/') : 'index',
  };
}

// feedback-<slug>-<YYYYMMDD>-<HHMM>.json, in UTC, so the build can find it in the user's mail by its name.
export function feedbackFileName(slug: string, when: Date): string {
  const stamp = when.toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '-');
  return `feedback-${slug}-${stamp}.json`;
}

export function packFeedback(app: FeedbackApp, notes: readonly FeedbackNote[], when: Date): { name: string; text: string } {
  const file = {
    kind: FEEDBACK_KIND,
    version: 1,
    about: `Notes from a test version of ${app.name}. Each note is a tester's own words about the screen it names.`,
    app,
    sentAt: when.toISOString(),
    notes: notes.map(({ screen, route, at, text, screenshot }) => ({ screen, route, at, text, screenshot })),
  };
  return { name: feedbackFileName(app.slug, when), text: `${JSON.stringify(file, null, 2)}\n` };
}
