// The app's own name and support address, read from app.json so there is one place to change them.
import appJson from '../app.json';

export const appName: string = appJson.expo.name;
// The address the Contact us item opens an email to (src/components/ContactUs.tsx). The user's choice;
// npm run check:ready refuses the starter's stand-in.
export const supportEmail: string = appJson.expo.extra.supportEmail;
