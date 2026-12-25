// Every line the Drift Board says (spec 6.3). Never "waiting", "still", "yet" or "haven't" about a partner.
import type { ItemKind, NoteColor } from '../types';

export const NOTE_PLACEHOLDERS = [
  'Something they should know…',
  'A tiny thank-you…',
  "Don't forget…",
  'Today I noticed…',
  'Proud of you for…',
  'Dinner idea:',
  'Out of the blue:',
  "Later, let's…",
] as const;

/** Tokens only, so notes follow the theme. `bg` is the paper, `edge` the fold. */
export const NOTE_COLORS: readonly { id: NoteColor; label: string; bg: string; edge: string }[] = [
  { id: 'sand', label: 'Sand', bg: 'bg-shell-soft', edge: 'text-shell' },
  { id: 'coral', label: 'Coral', bg: 'bg-accent-soft', edge: 'text-accent' },
  { id: 'kelp', label: 'Kelp', bg: 'bg-primary-soft', edge: 'text-primary' },
  { id: 'pearl', label: 'Pearl', bg: 'bg-pearl-soft', edge: 'text-pearl' },
  { id: 'moss', label: 'Moss', bg: 'bg-good-soft', edge: 'text-good' },
  { id: 'sun', label: 'Sunbeam', bg: 'bg-warn-soft', edge: 'text-warn' },
];
export const noteColor = (id: NoteColor) => NOTE_COLORS.find((c) => c.id === id) ?? NOTE_COLORS[0];

export const KIND_EMOJI: Record<ItemKind, string> = { note: '📝', doodle: '✏️', photo: '📷', sticker: '✨' };

export const COPY = {
  padHint: (name: string) => `Draw anything. ${name} will find it.`,
  padHintSolo: 'Draw anything. It goes straight on the board.',
  giftSent: (name: string) => `Sent. It's waiting at the top of ${name}'s board.`,
  giftStrip: 'Drifted in for you',
  giftFrom: (name: string) => `A doodle note from ${name}`,
  drawingHere: (name: string) => `${name} is drawing here`,
  drewTogether: 'You drew together',
  full: 'The board is full. Unpin something, or let the tide take it.',
  photosFull: "Twenty photos is this board's limit. Unpin one, or let the tide take it.",
  crowded: 'Getting crowded. Let the tide take it?',
  washMine: 'The tide took it',
  washTheirs: (name: string) => `${name} let the tide take the board`,
  washRace: (name: string) => `${name} just let the tide in. The board is already fresh.`,
  undone: 'Back on the board, right where it was.',
  offlineBoard: "Offline. Pins will sync when you're back.",
  offlineInk: 'Offline. Your ink will sync later.',
  offlineWash: 'The tide needs a connection.',
  offlinePhoto: "Photos need a connection. Yours stays here until you're back.",
  photoFailed: "That photo didn't make it. Try again?",
  photoLimit: "That's a lot of photos for one day. Try again tomorrow.",
  photoTooBig: 'That photo is too big to pin, or your photo space is full.',
  emptyWash: 'Nothing to wash yet',
  unpaired: "They'll find these when they climb aboard.",
  emptyBody: (name: string) => `Pin a note, a doodle or a photo. ${name} sees it next time they look.`,
  gone: 'That one has drifted away for good',
  padFull: 'This page is full. Undo a little, or start a fresh doodle.',
  padGone: 'This doodle drifted to the archive. Keep drawing, or pin it back.',
} as const;
