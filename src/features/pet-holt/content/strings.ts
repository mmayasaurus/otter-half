// Every fixed line of the den (spec 6.10). Second person, sentence case.
import type { DrawerTab } from '../logic/pieces';
import type { MoveReason, Zone } from '../types';

export const S = {
  title: 'The Holt',
  yourNook: 'Your nook',
  theirNook: (otter: string) => `${otter}’s nook`,
  commons: 'The commons',
  spareNook: 'A spare nook, swept and waiting',
  sparePlaque: 'A spare nook',
  spareChalk: 'swept and waiting',
  waiting: (n: number) => `${n} ${n === 1 ? 'thing is' : 'things are'} looking for a spot`,
  yours: 'yours',
  out: (label: string) => `Out: ${label}`,
  outPlain: 'Out on a voyage',
  inTheDenToo: (name: string) => `${name} is in the den too`,
  moreNew: (n: number) => `and ${n} more new ${n === 1 ? 'thing' : 'things'}`,

  footer: { nook: 'My nook', commons: 'Commons', plans: 'Plans', arrange: 'Arrange', list: 'List', done: 'Done' },
  theirsToArrange: (otter: string) => `This nook is ${otter}’s to arrange.`,

  emptyDen: {
    title: 'Bare walls, big plans.',
    body: 'Voyages bring keepsakes home, and anything for the den you pick up lands in your drawer.',
    action: 'Visit the market',
  },
  offlineDen: 'You’re at sea. Your nook still works; the commons waits for the Raft.',
  offlineCommons: 'The commons waits for the Raft. Your nook still works at sea.',

  tabs: { mine: 'Mine', chest: 'Shared chest' } satisfies Record<DrawerTab, string>,
  emptyTab: {
    mine: 'Nothing waiting in here. Everything you own is on show.',
    chest: 'The chest is empty. Tidy den.',
  } satisfies Record<DrawerTab, string>,
  emptyChip: 'Nothing of that sort in here right now.',
  chips: { all: 'All', floor: 'Floor', wall: 'Wall', hang: 'Hang', rug: 'Rug', shelf: 'Shelf', water: 'Water' },
  takeHome: 'Take home',
  tookHome: 'Back in your drawer.',
  placeForMe: 'Place for me',
  neverMind: 'Never mind',
  inPaw: (item: string) => `${item} is in your paws. Tap a spot, or let it find its own.`,
  dragHint: 'Drag something up into the room, or tap it.',
  dropAway: 'Let go to put it away',

  bar: {
    left: 'Left', right: 'Right', up: 'Up', down: 'Down', flip: 'Flip', forward: 'Forward', back: 'Back',
    toCommons: 'To the commons', toNook: 'To my nook', away: 'Put away', putBack: 'Put it back where it was', close: 'Done with this',
  },
  tucked: 'Tucked in the chest.',
  drawered: 'Back in your drawer.',
  undo: 'Undo',
  goLook: 'Go look',
  movedTo: { commons: (item: string) => `${item} is in the commons now.`, nook: (item: string) => `${item} is in your nook now.` },
  wasThere: (when: string) => `Was in the commons until ${when}`,
  partnerMoved: (name: string) => `${name} just moved that.`,
  conflictMoved: (name: string) => `${name} moved that just now.`,
  conflictFirst: (name: string) => `${name} got to that one first.`,
  slow: 'The Raft is slow to answer. Try that again.',
  hopped: (item: string) => `Two things landed on one spot. The ${item} hopped aside.`,
  noSpot: 'No spot for that one in here right now.',

  list: {
    title: 'Pieces', empty: 'Nothing on show in here yet.', add: 'Add from the drawer', addTitle: 'From the drawer',
    actions: (item: string) => `What to do with ${item}`, yours: 'yours', raft: 'the Raft’s', theirs: (name: string) => `${name}’s`,
  },
  shelf: {
    title: 'The shelf', rail: 'The blanket rail', change: 'Change what’s on show',
    empty: 'An empty shelf is just a shelf with plans. Voyage finds sit here.', emptyRail: 'A rail for blankets.',
  },

  plans: {
    title: 'Plans', nook: 'My nook', commons: 'Commons', switch: 'Which room',
    save: 'Save this room as a plan', saveBody: 'Keeps where everything is right now, so you can put it up again any day.',
    nameTitle: 'Name this plan', nameLabel: 'Name', needName: 'A plan likes to have a name.',
    saved: (name: string) => `“${name}” is in the plan drawer.`,
    full: 'Six plans is a full drawer. Replace one?', savedBy: (name: string) => `Saved by ${name}`,
    pieces: (n: number) => (n === 1 ? '1 piece' : `${n} pieces`),
    before: (name: string) => (name === 'last change' ? 'Before the last change' : `Before “${name}”`),
    putUp: 'Put this up', rename: 'Rename', copy: 'Save a copy', remove: 'Delete', more: (name: string) => `More for ${name}`,
    removeTitle: (name: string) => `Delete “${name}”?`, removeBody: 'The room stays exactly as it is. Only the plan goes.',
    confirmTitle: (name: string) => `Put up “${name}”?`,
    same: 'The room already looks like that.',
    up: (name: string) => `“${name}” is up.`, revert: 'Put it back the way it was',
    empty: 'No plans saved yet.', emptyBody: 'Arrange a room you like, then keep it here for a rainy week.',
    offline: 'Putting a plan up needs the Raft.', shifted: 'The den shifted while that was going up. Try once more?',
    allTheirs: (name: string) => `All six are ${name}’s. Ask for a drawer to share.`,
    bareRoom: 'There is nothing on show in here to save yet.',
  },

  crate: {
    mine: 'A crate for your nook', raft: 'A crate for the commons', open: 'tap to open', needsSignal: 'Needs a signal. It keeps.',
    mineOpened: (items: string) => `For the nook: ${items}. They are in your drawer.`,
    raftOpened: (items: string) => `For the commons: ${items}. They are in the shared chest.`,
    title: 'Housewarming', arrange: 'Find them a spot', later: 'In a while',
  },
  flag: (otter: string, when: string) => `${otter} put this here ${when}`,
  newFrom: (name: string) => `new from ${name}`,

  show: { ask: 'The den looks different.', button: (name: string) => `Show ${name}`, sent: (name: string) => `${name} will get a little note.` },
  nudge: { title: (otter: string) => `${otter} has been moving furniture`, body: 'Come and see the den.' },
  feed: {
    one: (item: string) => `put the ${item} in the commons`, many: (n: number) => `brought ${n} new things into the commons`,
    movedIn: 'have both moved into the Holt',
  },
  reward: 'First arrangement',

  settings: {
    title: 'Den settings', open: 'Den settings', sounds: 'Den sounds', off: 'Off', tap: 'On tap',
    soundsHelp: 'Chimes, bells and pebbles play when you tap them.',
    flags: 'Paw flags on new things', flagsHelp: 'A small pennant on whatever arrived while you were out.',
    feed: 'Tell the feed about commons changes', feedHelp: 'At most one line a day from each of you. Either of you can switch it.',
    promises: 'Three promises of the commons',
    promiseList: [
      'Nothing is deleted. A piece lifted out goes to the shared chest.',
      'Nothing is overwritten. Two paws on one piece: the first one has it, the other one hears about it.',
      'A move your partner made can be put back for a day.',
    ],
  },
} as const;

/** Refusals that are the same whatever the piece is. `h` names who and where. */
export interface HintNames { otter: string; partner: string; room: 'nook' | 'commons'; cap: number }

const FULL = (h: HintNames) => (h.room === 'nook'
  ? `This nook is happily full (${h.cap} pieces). Tuck one away to make room.`
  : `The commons is happily full (${h.cap} pieces). Tuck one away first.`);

export const ZONE_HOME: Readonly<Record<Zone, string>> = {
  floor: 'That one stands on the floor.',
  rug: 'Rugs like the floor.',
  wall: 'That one wants a bit of wall.',
  hang: 'That one hangs from the ceiling.',
  water: 'Floats need the water by the den mouth.',
  shelf: 'Keepsakes sit on a shelf.',
  rack: 'Blankets hang on the rail in the commons.',
};

const HINTS: Readonly<Record<Exclude<MoveReason, 'zone-not-here'>, (h: HintNames, zone?: Zone) => string>> = {
  'out-of-bounds': () => 'A little further in. It pokes through the wall.',
  fixture: () => 'The shelf or the window lives there.',
  occupied: () => 'Something’s already there.',
  'slot-kind': (_h, zone) => (zone === 'rack' ? 'Blankets go on the rail, not the shelf.' : 'The rail is for blankets.'),
  'slot-taken': () => 'That slot is taken. Try its neighbour.',
  'room-full': FULL,
  'not-your-nook': (h) => `That’s ${h.otter}’s nook. Paws off the cushions.`,
  'not-yours': (h) => `That one is ${h.otter}’s to carry.`,
  'held-by-partner': (h) => `${h.partner} has a paw on that.`,
  'offline-shared': () => S.offlineCommons,
  pending: () => 'Just settling that one. A moment.',
  'no-room-back': () => 'No room where it was. Clear a spot and try again.',
  'nothing-to-undo': () => 'That one is staying where it is.',
  gone: () => 'That one is not in the den any more.',
};

export function hint(reason: MoveReason, names: HintNames, zone: Zone = 'floor'): string {
  return reason === 'zone-not-here' ? ZONE_HOME[zone] : HINTS[reason](names, zone);
}
export const HINT_REASONS = Object.keys(HINTS) as Exclude<MoveReason, 'zone-not-here'>[];

/** 'Moves 7 pieces, tucks 2 away. 1 piece is busy elsewhere and stays where it is.' */
export function planSummary(r: { moved: number; tucked: number; busy: number; gone: number }): string {
  const n = (count: number) => (count === 1 ? '1 piece' : `${count} pieces`);
  const does = [r.moved ? `moves ${n(r.moved)}` : '', r.tucked ? `tucks ${r.moved ? r.tucked : n(r.tucked)} away` : ''].filter(Boolean).join(', ');
  const parts = [does ? `${does[0]!.toUpperCase()}${does.slice(1)}.` : ''];
  if (r.busy) parts.push(`${n(r.busy)} ${r.busy === 1 ? 'is busy elsewhere and stays where it is' : 'are busy elsewhere and stay where they are'}.`);
  if (r.gone) parts.push(`${n(r.gone)} ${r.gone === 1 ? 'has' : 'have'} moved out of the den.`);
  return parts.filter(Boolean).join(' ');
}

export function andList(items: readonly string[]): string {
  if (items.length < 2) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}
