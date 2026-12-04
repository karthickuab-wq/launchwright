import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { FeedbackLayer } from '../src/feedback/FeedbackLayer';
import { feedbackFileName, packFeedback, screenOf } from '../src/feedback/pack';

// The app's update channel decides whether the button shows: "preview" is the Android test version.
const mockUpdates = { channel: 'preview' as string | null };
jest.mock('expo-updates', () => ({ get channel() { return mockUpdates.channel; } }));
jest.mock('expo-router', () => ({ usePathname: () => '/more', useSegments: () => ['(tabs)', 'more'] }));
jest.mock('react-native-view-shot', () => ({ captureScreen: jest.fn(async () => 'SHOT') }));
const mockWritten: Record<string, string> = {};
jest.mock('expo-file-system', () => ({
  Paths: { cache: 'file:///cache' },
  File: class {
    uri: string;
    constructor(dir: string, name: string) { this.uri = `${dir}/${name}`; }
    create() {}
    async write(text: string) { mockWritten[this.uri] = text; }
  },
}));
const mockShare = jest.fn(async () => undefined);
jest.mock('expo-sharing', () => ({ isAvailableAsync: async () => true, shareAsync: (...args: unknown[]) => mockShare(...(args as [])) }));

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };
const show = () => render(<SafeAreaProvider initialMetrics={metrics}><FeedbackLayer /></SafeAreaProvider>);
// The form opens after the picture is taken, a moment after the tap: wait until it shows, however long that takes.
const openForm = async (name = 'Feedback') => {
  await act(async () => {
    await fireEvent.press(screen.getByRole('button', { name }));
  });
  await screen.findByText(/About the screen/);
};

// A cold start (the first run, or after `npx jest --clearCache`) compiles the app's modules first, which can take
// longer than Jest's 5 seconds.
jest.setTimeout(20000);

describe('the Feedback button', () => {
  beforeEach(() => { mockUpdates.channel = 'preview'; mockShare.mockClear(); });

  it('shows nothing in a store version, Expo Go or the tests\' default', async () => {
    for (const channel of ['production', null]) {
      mockUpdates.channel = channel;
      await show();
      expect(screen.queryByRole('button', { name: 'Feedback' })).toBeNull();
    }
  });

  it('saves a note with its screen and screenshot, and sends every note in one file', async () => {
    await show();
    await openForm();
    expect(screen.getByText('About the screen /more')).toBeTruthy();
    expect(screen.getByLabelText('Screenshot of this screen')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Your note'), 'The Tap here button is hard to find');
    await fireEvent.press(screen.getByRole('button', { name: 'Save note' }));
    expect(screen.getByRole('button', { name: 'Feedback (1)' })).toBeTruthy();

    await openForm('Feedback (1)');
    await fireEvent.press(screen.getByRole('button', { name: 'Leave the screenshot out' }));
    await fireEvent.changeText(screen.getByLabelText('Your note'), 'No way back to Home');
    await act(async () => { await fireEvent.press(screen.getByRole('button', { name: 'Send 2 notes' })); });

    expect(mockShare).toHaveBeenCalledTimes(1);
    const [uri, options] = mockShare.mock.calls[0] as unknown as [string, { mimeType: string }];
    expect(uri).toMatch(/^file:\/\/\/cache\/feedback-starter-app-\d{8}-\d{4}\.json$/);
    expect(options.mimeType).toBe('application/json');
    const file = JSON.parse(mockWritten[uri]);
    expect(file.kind).toBe('launchwright-feedback');
    expect(file.notes).toHaveLength(2);
    expect(file.notes.map((n: { screen: string; route: string }) => `${n.screen} ${n.route}`)).toEqual(['/more (tabs)/more', '/more (tabs)/more']);
    expect(file.notes[0].text).toBe('The Tap here button is hard to find');
    expect(file.notes[0].screenshot).toBe('data:image/jpeg;base64,SHOT');
    expect(file.notes[1].screenshot).toBeNull();
    expect(screen.getByRole('button', { name: 'Clear the sent notes' })).toBeTruthy();
  });

  it('asks for words or the screenshot before saving an empty note', async () => {
    await show();
    await openForm();
    await fireEvent.press(screen.getByRole('button', { name: 'Leave the screenshot out' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save note' }));
    expect(screen.getByText('Write a note first, or add the screenshot.')).toBeTruthy();
  });
});

describe('the feedback file', () => {
  it('names the screen of every note, even with no address', () => {
    expect(screenOf('/recipe/4', ['recipe', '[id]'])).toEqual({ screen: '/recipe/4', route: 'recipe/[id]' });
    expect(screenOf('', [])).toEqual({ screen: '/', route: 'index' });
    expect(screenOf(undefined, ['(tabs)'])).toEqual({ screen: '/', route: '(tabs)' });
  });

  it('is named after the app and the time, so it can be found in the mail', () => {
    expect(feedbackFileName('pantry-pal', new Date('2026-12-02T19:04:30Z'))).toBe('feedback-pantry-pal-20261202-1904.json');
    const app = { name: 'Pantry Pal', slug: 'pantry-pal', version: '1.0.0', platform: 'android', os: '35' };
    const { text } = packFeedback(app, [{ screen: '/', route: '(tabs)', at: 'now', text: 'Hi', screenshot: null }], new Date('2026-12-02T19:04:30Z'));
    expect(JSON.parse(text)).toMatchObject({ kind: 'launchwright-feedback', version: 1, app, notes: [{ screen: '/', text: 'Hi' }] });
  });
});
