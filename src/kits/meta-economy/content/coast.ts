// Names and prompts for the Lantern Coast (spec 4.11 and section 6).

/** Coast 2 onwards: FIRST[(k - 2) mod 12] + ' ' + SECOND[floor((k - 2) / 12) mod 12]. */
export const COAST_FIRST: readonly string[] = [
  'Driftglass', 'Saltwhistle', 'Emberkelp', 'Moonwrack', 'Pebblesong', 'Foamlight',
  'Gullfeather', 'Amberwave', 'Mistharbour', 'Otterstone', 'Tidemoss', 'Brinelily',
];
export const COAST_SECOND: readonly string[] = [
  'Shore', 'Bay', 'Reach', 'Strand', 'Sound', 'Cape', 'Cove', 'Point', 'Narrows', 'Haven', 'Bight', 'Spit',
];

/** The spots reached by lanterns 10, 20, … 100 of every coast. */
export const WAYPOINTS: readonly string[] = [
  'the first jetty', 'Gull Rock', 'the tide stairs', 'Whistling Arch', 'Seal Ledge',
  'the net loft', 'Foghorn Point', 'the sunken bell', 'Halfmoon Inlet', 'the far light',
];

/** Placeholders for the dedication field; the sheet shows a different one each time. */
export const PLACEHOLDERS: readonly string[] = [
  'For the night we\u2026',
  'Because you always\u2026',
  'One for the bad days',
  'For a small thing that went right',
  'For someone we miss',
  'For next summer',
  'For the long drive home',
  'For the joke nobody else gets',
  'For the first place we lived',
  'For soup, and for Sunday mornings',
  'For the plan that changed',
  'For whoever sails past',
];
