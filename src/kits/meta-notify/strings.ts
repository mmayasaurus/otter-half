// Every word on this kit's screens (spec section 6). Checked by both copy lints in __tests__/strings.test.ts.
import { defineStrings } from '@/core/copy';
import { NUDGE_STRINGS } from './nudgeStrings';

export const SCREEN_STRINGS = {
  'inbox.title': 'Bottle Post',
  'inbox.menu': 'More',
  'inbox.menu.all': 'Mark everything as seen',
  'inbox.menu.settings': 'Nudge settings',
  'inbox.waiting': 'Waiting for you',
  'inbox.recent': 'Washed up lately',
  'inbox.end': "That's everything. Older bottles have drifted off.",
  'inbox.empty.title': 'No bottles right now. Calm water.',
  'inbox.empty.btn': 'See the Wake',
  'inbox.error.title': 'Bottle Post is tangled in kelp.',
  'inbox.unread': 'New',
  'inbox.done': 'Done',
  'inbox.times': '×{n}',
  'inbox.row.menu': 'More for this bottle',
  'inbox.row.tuck': 'Tuck away',
  'inbox.row.adrift': 'Set adrift',
  'group.today': 'Today',
  'group.yesterday': 'Yesterday',
  'group.week': 'Earlier this week',
  'group.earlier': 'Earlier',
  'offline.chip': "At sea. Showing what's on this phone.",

  'sealed.partner': 'A bottle from {partner}',
  'sealed.partner.solo': 'A bottle for you',
  'sealed.you': 'A bottle for you',

  'tray.label': 'Waiting for you',
  'tray.more': 'and {n} more',
  'tray.plain': 'and more in Bottle Post',
  'tray.empty': 'Nothing needs you right now.',

  'bottle.title': "Today's bottle",
  'bottle.more': '+{n} more',
  'bottle.cork': 'Cork it',

  'bell.label': 'Bottle Post',
  'bell.waiting': 'Bottle Post, {n} waiting for you',
  'bell.new': 'Bottle Post, new bottles',

  'stamp.sending': 'Sending',
  'stamp.raft': 'On the Raft',
  'stamp.phone': 'On their phone',
  'stamp.sea': "At sea. It'll go when you're back in range.",

  'wake.title': 'The Wake',
  'wake.whole': 'The whole Wake',
  'wake.more': '+{n} more',
  'wake.empty': 'Still water. Whatever the two of you do next leaves the first ripple.',
  'wake.earlier': 'Earlier',
  'wake.begin': 'This is where your Wake begins.',
  'wake.settle': 'Small ripples settle after a season. Milestones stay.',
  'wake.error.title': 'The Wake is tangled in kelp.',
  'wake.someone': 'Someone on the Raft',
  'wake.we': 'We',
  'wake.react.btn': 'React',
  'wake.reactions': 'Reactions',
  'wake.reaction.by': '{name}: {reaction}',

  'react.heart': 'Heart',
  'react.laugh': 'Laugh',
  'react.wow': 'Wow',
  'react.proud': 'Proud of you',
  'react.hug': 'Hug',

  'quiet.title': 'Quiet tide',
  'quiet.1': 'An hour',
  'quiet.4': 'Four hours',
  'quiet.24': 'Until this time tomorrow',
  'quiet.until': 'Quiet until {time}',
  'quiet.until.day': 'Quiet until {day}, {time}',
  'quiet.end': 'End quiet tide',
  'quiet.note': 'Bottles still land in Bottle Post. Nothing chimes. Nobody is told.',

  'prefs.screen': 'Nudges',
  'prefs.partner': 'From {partner}',
  'prefs.partner.solo': 'From your partner',
  'prefs.partner.note': 'Notes, touches and gifts chime as they arrive.',
  'prefs.turn': 'Your turn',
  'prefs.turn.note': 'Moves and reveals, gently bundled.',
  'prefs.app': 'The daily bottle',
  'prefs.app.note': 'App news in one bottle a day, at a time you pick.',
  'prefs.app.time': 'Bottle time',
  'prefs.hours': 'Quiet hours',
  'prefs.hours.note': 'Nothing rings your phone between these times.',
  'prefs.hours.from': 'From',
  'prefs.hours.to': 'To',
  'prefs.discreet': 'Keep it discreet',
  'prefs.discreet.note': 'Banners say only that a bottle washed up.',
  'prefs.tide.note': 'A private hush for an hour, four, or a day.',
  'prefs.long': 'Keep toasts up longer',
  'prefs.foot': 'These are yours alone. Nobody is told what you choose here.',
} as const;

const ALL = { ...SCREEN_STRINGS, ...NUDGE_STRINGS } as const;
export type StringKey = keyof typeof ALL;

export const t = defineStrings<StringKey>(ALL);
