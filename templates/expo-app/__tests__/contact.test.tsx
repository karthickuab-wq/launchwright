import { fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { ContactUs } from '../src/components/ContactUs';
import { appName, supportEmail } from '../src/config';

it('Contact us opens an email to the app\'s support address, and shows the address', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await render(<ContactUs />);
  expect(screen.getByText(`Or write to ${supportEmail}`)).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Contact us' }));
  expect(open).toHaveBeenCalledWith(`mailto:${supportEmail}?subject=${encodeURIComponent(appName)}`);
});
