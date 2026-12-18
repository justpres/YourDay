/**
 * Play Store legal, privacy, and attribution metadata for YourDay.
 * Update privacyPolicyUrl, supportUrl, and supportEmail to match your live hosted
 * site (docs/) and Play Console developer contact before submitting to Google Play.
 */
export const LEGAL_CONFIG = {
  appName: 'YourDay',
  packageId: 'app.yourday.notebook',
  publisherName: 'YourDay Studio',
  supportEmail: 'support@yourday.app',
  privacyPolicyUrl: 'https://justpres.github.io/yourday/privacy.html',
  supportUrl: 'https://justpres.github.io/yourday/',
  policyLastUpdated: 'December 18, 2026',
} as const;

export const WELLNESS_AND_OFFLINE_NOTE =
  'YourDay is a private personal journal for reflection and general wellbeing, not a medical or clinical service. Your Private Squad runs 100% offline using local scripts and never sends entries to cloud AI or external servers.';

export interface PolicySection {
  title: string;
  body: string;
}

export const PRIVACY_POLICY_SECTIONS: PolicySection[] = [
  {
    title: '1. Zero Data Collection',
    body: 'YourDay operates 100% offline on your device. We do not collect, store, transmit, sell, or share personal information, diary entries, moods, photos, or device identifiers. There are no accounts, no cloud servers, no advertisements, and no third-party analytics or crash-tracking SDKs.',
  },
  {
    title: '2. Local-Only Storage & Backups',
    body: 'Your moments, diary books, photos, and settings are stored strictly inside private application storage on your device. Android cloud auto-backup is disabled so private entries are never uploaded automatically. When you tap Export Local ZIP Backup, a portable archive is created locally and shared only where you explicitly choose.',
  },
  {
    title: '3. Device Permissions',
    body: 'Camera is requested only when you choose to snap a photo inside the composer or diary editor. Photo imports use the system Android Photo Picker without broad storage permissions. Biometric Lock uses your device security hardware through Android BiometricPrompt, and your PIN hash is stored locally in encrypted SecureStore. Local Notifications (POST_NOTIFICATIONS on Android 13+) are optional and cover Time Capsule unlock alerts and opt-in Monthly or Yearly YourDay Wrapped recap alerts; alerts are scheduled strictly on-device with zero push servers, zero Firebase, and zero personal content, journal text, or moods in alerts.',
  },
  {
    title: '4. Offline Private Squad',
    body: 'Companion notes and margin reactions are generated entirely on your device using deterministic local scripts and word lists. Your writing is never sent to any external AI model or cloud API.',
  },
  {
    title: '5. Your Control & Deletion',
    body: 'You can delete individual pages or books anytime, wipe all local data in Vault > Erase All Local Data, or uninstall YourDay to remove all stored data from your device. Because no data is kept on remote servers, export a local ZIP backup before erasing or switching phones.',
  },
  {
    title: '6. Wellness Note & Audience',
    body: 'YourDay is designed for personal journaling and everyday reflection for users aged 13 and older. It is not a medical, diagnostic, or therapy application.',
  },
];

export interface OpenSourceCredit {
  name: string;
  license: string;
  attribution: string;
}

export const OPEN_SOURCE_CREDITS: OpenSourceCredit[] = [
  {
    name: 'Expo & Expo Modules',
    license: 'MIT',
    attribution: '650 Industries, Inc.',
  },
  {
    name: 'React & React Native',
    license: 'MIT',
    attribution: 'Meta Platforms, Inc. and contributors',
  },
  {
    name: 'Lucide Icons (lucide-react-native)',
    license: 'ISC',
    attribution: 'Lucide Contributors',
  },
  {
    name: 'Google Fonts (Caveat, Patrick Hand, Nunito)',
    license: 'SIL OFL-1.1 / MIT',
    attribution: 'Impallari Type, Patrick Wagesreiter, Vernon Adams, and Expo Google Fonts',
  },
  {
    name: 'DiceBear Avatar Styles (Lorelei, Notionists, Open Peeps, Thumbs)',
    license: 'CC0 1.0 (Art) / MIT (Code)',
    attribution: 'Lisa Wischofsky, Zoish, Pablo Stanley, and DiceBear',
  },
  {
    name: 'AFINN-165 Sentiment Word List',
    license: 'MIT / ODbL-1.0',
    attribution: 'Finn Arup Nielsen and Titus Wormer',
  },
  {
    name: 'fflate, @noble/hashes, date-fns, react-native-svg',
    license: 'MIT',
    attribution: 'Respective open-source maintainers',
  },
];
