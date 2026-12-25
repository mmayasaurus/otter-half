// Every line of this kit that can reach a lock screen (spec 6.1). No imports: the Worker bundles this file.
// Rules (checked in __tests__/copy.test.ts): nudge lint, no "today" or "tonight", title at most 36 code points
// and body at most 100 once filled. These lines describe what arrived, never what is pending.
export const PUSH_STRINGS = {
  'push.fallback.title': 'A bottle washed up',
  'push.bundle.turn.title': '{n} things are ready on the Raft',
  'push.bundle.turn.body': 'Moves and reveals, whenever suits.',
  'push.morning.title': 'The morning tide left {n} bottles',
  'push.morning.body.both': '{n} from {partner}, {count} ready to play.',
  'push.morning.body.partner': 'All from {partner}.',
  'push.morning.body.turn': 'Moves and reveals, ready when it suits.',
  'push.quiet.title': '{n} bottles washed up in the quiet',
  'push.digest.title': 'A bottle from the Cove',
  'push.digest.body.many': '{n} bits of news inside.',
  'push.digest.body.report': 'Plus {n} more bits of news in the bottle.',
  'push.digest.body.report.one': 'Plus one more bit of news in the bottle.',
  'push.farewell.title': 'The Cove is here whenever you like.',
} as const satisfies Record<string, string>;

export type PushLine = keyof typeof PUSH_STRINGS;

/** Fill a lock-screen line. A missing value prints nothing rather than a placeholder. */
export function pushLine(key: PushLine, vars: Record<string, string | number> = {}): string {
  return PUSH_STRINGS[key].replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? '')).replace(/\s{2,}/g, ' ').trim();
}
