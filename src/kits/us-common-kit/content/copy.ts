// Micro-copy shared by the kit's components (spec 6.6).
export const DEFAULT_REACTIONS: string[] = ['❤️', '😂', '🥹', '👏', '🔥', '🦦'];

/** Spoken names for the default palette, so a chip reads "Your reaction: heart". */
export const REACTION_NAMES: Record<string, string> = {
  '❤️': 'heart', '😂': 'laughing', '🥹': 'moved', '👏': 'applause', '🔥': 'fire', '🦦': 'otter',
};

export const COPY = {
  whoGroup: 'Whose is it?',
  threadEmptyTitle: 'Nothing here yet',
  threadEmptyBody: 'Say it where the thing is.',
  threadPlaceholder: 'Add a note…',
  editTooLate: 'That one can no longer be changed. Send this as a new note?',
  stampIdle: 'I saw that',
  stampDone: 'Seen — thank you',
  keepRefused: 'This one stays between you two',
  syncPending: "Will sync when you're back online",
  capReached: "Today's three waves are out at sea",
  waveSent: 'Wave sent',
  waveTooSoon: 'Already waved about this. Give it an hour',
  skyToCome: 'It goes up on their next visit',
  apartHelper: 'Shows both skies and favours ideas that work from afar',
} as const;

/** 30 common ISO 4217 codes for the profile's display currency. */
export const CURRENCIES: { code: string; name: string }[] = [
  { code: 'USD', name: 'US dollar' }, { code: 'EUR', name: 'Euro' }, { code: 'GBP', name: 'Pound sterling' },
  { code: 'JPY', name: 'Japanese yen' }, { code: 'CAD', name: 'Canadian dollar' }, { code: 'AUD', name: 'Australian dollar' },
  { code: 'NZD', name: 'New Zealand dollar' }, { code: 'CHF', name: 'Swiss franc' }, { code: 'SEK', name: 'Swedish krona' },
  { code: 'NOK', name: 'Norwegian krone' }, { code: 'DKK', name: 'Danish krone' }, { code: 'PLN', name: 'Polish złoty' },
  { code: 'CZK', name: 'Czech koruna' }, { code: 'HUF', name: 'Hungarian forint' }, { code: 'RON', name: 'Romanian leu' },
  { code: 'TRY', name: 'Turkish lira' }, { code: 'ILS', name: 'Israeli shekel' }, { code: 'AED', name: 'UAE dirham' },
  { code: 'ZAR', name: 'South African rand' }, { code: 'INR', name: 'Indian rupee' }, { code: 'CNY', name: 'Chinese yuan' },
  { code: 'HKD', name: 'Hong Kong dollar' }, { code: 'SGD', name: 'Singapore dollar' }, { code: 'KRW', name: 'South Korean won' },
  { code: 'THB', name: 'Thai baht' }, { code: 'PHP', name: 'Philippine peso' }, { code: 'IDR', name: 'Indonesian rupiah' },
  { code: 'MXN', name: 'Mexican peso' }, { code: 'BRL', name: 'Brazilian real' }, { code: 'ARS', name: 'Argentine peso' },
];

/** Region → currency (40 entries) for the first-run guess. Euro-area regions share one row each. */
export const REGION_CURRENCY: Record<string, string> = {
  US: 'USD', GB: 'GBP', CA: 'CAD', AU: 'AUD', NZ: 'NZD', JP: 'JPY', CH: 'CHF', SE: 'SEK', NO: 'NOK', DK: 'DKK',
  PL: 'PLN', CZ: 'CZK', HU: 'HUF', RO: 'RON', TR: 'TRY', IL: 'ILS', AE: 'AED', ZA: 'ZAR', IN: 'INR', CN: 'CNY',
  HK: 'HKD', SG: 'SGD', KR: 'KRW', TH: 'THB', PH: 'PHP', ID: 'IDR', MX: 'MXN', BR: 'BRL', AR: 'ARS',
  DE: 'EUR', FR: 'EUR', ES: 'EUR', IT: 'EUR', NL: 'EUR', BE: 'EUR', PT: 'EUR', IE: 'EUR', AT: 'EUR', FI: 'EUR', GR: 'EUR',
};

/** Regions whose week conventionally starts on Sunday (used only when Intl week info is unavailable). */
export const SUNDAY_REGIONS = ['US', 'CA', 'MX', 'BR', 'JP', 'KR', 'IL', 'IN', 'PH', 'ZA', 'HK', 'AU', 'AR', 'TH', 'ID', 'SG'];

export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const WEEKDAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
