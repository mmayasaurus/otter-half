// Every user-facing string of Chat that is not content (spec 6.3). Gender-neutral, PG-13, never deficit-framed.
export const REACTION_DEFAULTS: readonly string[] = ['❤️', '😂', '🥹', '👍', '🫶', '🔥'];

export const COPY = {
  // header
  'header.typing': 'writing…',
  'header.here': 'here with you',
  'header.around': 'around',
  'header.timeFor': '{time} for {name}',
  'header.solo': 'Just you so far',
  'offline.banner': 'Offline. It all goes when you surface.',

  // thread
  'divider.left': 'Left for you',
  seen: 'seen',
  edited: 'edited',
  'unsent.mine': 'You unsent a message',
  'unsent.theirs': '{name} unsent a message',
  'quote.unsent': 'Unsent message',
  'pill.new': '↓ {n} new',
  'pill.bottom': '↓',
  'pill.surfaced': '↑ An earlier message just surfaced',
  'thread.begin': 'This is where your thread begins · {day}',
  'thread.swimming': 'Swimming back to {month}…',
  'thread.olderOffline': 'Older messages need a connection',
  'thread.retry': 'Try again',
  'thread.notFound': "Couldn't find that message",
  'unknown.kind': 'A message from a newer version of Otter Half',
  'unpaired.note': "They'll find these when they climb aboard.",
  'show.more': 'Show more',
  'show.less': 'Show less',
  'both.clocks': '{mine} for you · {theirs} for {name}',

  // composer
  'composer.placeholder': 'Message {name}',
  'composer.placeholderSolo': 'Leave a note for later',
  'composer.send': 'Send',
  'composer.saveEdit': 'Save edit',
  'composer.editing': 'Editing',
  'composer.cancelEdit': 'Cancel edit',
  'composer.cancelReply': 'Cancel reply',
  'composer.replyingTo': 'Replying to {name}',
  'composer.emptyEdit': 'Unsend instead?',
  'composer.tooLong': 'Too long for one message by {n}. Two would do it.',
  'composer.returned': "That one didn't go. It's back in the box.",
  'composer.attach': 'Add photos, a sticker or an ear',
  'composer.reading': 'Getting your photos ready…',
  'edit.closed': "Edits close after 15 minutes. It's here as a new message if you want it.",

  // photos
  'photo.tooMany': 'Four per message. Send these, then the next batch.',
  'photo.unreadable': "Couldn't read one of those photos. Try another?",
  'photo.failed': "Didn't go",
  'photo.outboxFull': "That's as many photos as I can hold until you're back online.",
  'photo.unavailable': "This photo isn't available right now",
  'photo.alt': 'Photo from {name}, {day}',
  'photos.empty': "No photos yet. The first one's on you.",

  // menu
  copied: 'Copied',
  'star.toast': 'Starred',
  'star.keep': 'Keep in Driftwood',
  'later.toast': 'Saved for later',
  'keep.toast': 'Kept in Driftwood',
  'keep.refused': 'This one stays in the thread',
  'unsend.title': 'Unsend this message?',
  'unsend.body': 'It disappears for both of you. A small "unsent" line stays.',
  'unsend.confirm': 'Unsend',

  // quick taps
  'wave.quiet': "That's today's three waves. This one's a quiet wave; it's in the thread for when they look.",

  // ear mode
  'ear.sheetTitle': 'What would help?',
  'ear.note': 'About… (optional)',
  'ear.pin': 'Pin it',
  'ear.update': 'Update',
  'ear.mine': 'You asked for: {label}',
  'ear.theirs': '{name} would like: {label}',
  'ear.until': 'until {time}',
  'ear.change': 'Change',
  'ear.allGood': 'All good',
  'ear.thatHelped': 'That helped',
  'ear.justClosing': 'Just closing',
  'ear.prompt': 'Did the ear help?',
  'ear.helped': 'That helped.',
  'ear.marker': '{name} asked for an ear: {label}',
  'ear.markerMine': 'You asked for an ear: {label}',
  'ear.markerHelped': ' · that helped',
  'ear.sendHug': 'Send a hug',
  'ear.notifyTitle': '{name} would like your ear',

  // search, saved
  'search.label': 'Search your thread',
  'search.idle': 'A word or two you remember is enough. Any order will do.',
  'search.none': 'Nothing by that name yet. Try fewer words?',
  'search.back': 'Searched back to {month}',
  'search.further': 'Look further back',
  'search.whole': "That's the whole thread.",
  'saved.starEmpty': 'Star a message to find it here in a blink.',
  'saved.laterEmpty': 'Park things here to come back to: a link, a question, a thing to bring up in person.',

  // settings
  'settings.seen': 'Seen is a two-way street: switch yours off and theirs goes quiet for you too.',
  'settings.typing': 'Off means you neither send nor see them.',
  'settings.preview': 'Show the first words of a new message in my inbox.',
  'settings.tray': 'The row of one-tap otters above the message box.',
  'settings.sounds': "Little pops for sending and receiving. Follows the app's sound setting.",
  'settings.promise': 'Chat never shows when either of you was last here.',

  // widget
  'widget.hi': 'Say hi',
  'widget.wave': 'Send a wave',
  'widget.waved': 'Waved',
} as const;

export type CopyKey = keyof typeof COPY;

/** Look up a string and fill its {placeholders}. */
export function t(key: CopyKey, vars?: Record<string, string | number>): string {
  const s: string = COPY[key];
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (whole, name: string) => (name in vars ? String(vars[name]) : whole));
}
