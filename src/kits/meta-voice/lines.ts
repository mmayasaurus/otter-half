// The shared line bank (spec 6.2): words more than one module needs. Data only. Every line passes both
// lints (lines.test.ts). `solo` never names the partner. `calm` is the plain wording, for quiet screens and for
// people who turn "Plain words" on: it says what the line means with no sea in it, and is true with or without a
// partner. Notices and feed lines have neither: they are stored, and one phone's setting must not reach the other.
import type { Entry } from './types';

export const BANK = {
  // ---- greetings: by the member's own clock, no claims about anyone's day -----------------------------
  'greet.morning': {
    text: [
      "Morning, {me}. The water's calm.",
      'Up with the tide, {me}.',
      'Morning, {me}. Nothing urgent. There never is.',
      'Good morning, {me}. The gulls started without us.',
    ],
    calm: 'Good morning, {me}.',
  },
  'greet.midday': {
    text: [
      'Hello, {me}. Fine day for floating.',
      "Afternoon, {me}. The Cove's ticking along nicely.",
      'Hello, {me}. The sun is doing most of the work.',
      'Good to see you, {me}. Pull up a patch of water.',
    ],
    calm: 'Good afternoon, {me}.',
  },
  'greet.evening': {
    text: [
      'Evening, {me}. The lanterns are on.',
      'Evening, {me}. The day can put its feet up.',
      'Good evening, {me}. The tide has clocked off.',
      'Evening, {me}. Soft light, slow water.',
    ],
    calm: 'Good evening, {me}.',
  },
  'greet.late': {
    text: [
      "Still up, {me}? The otters won't tell.",
      "Late one, {me}. The water's quiet.",
      'Hello, {me}. Just you, the moon and one nosy crab.',
      'Night water, {me}. All the time in the world.',
    ],
    calm: 'Hello, {me}.',
  },

  // ---- the end of a member's day -----------------------------------------------------------------------
  'tucked': {
    text: [
      'All tucked in. See you when the tide turns.',
      "That's the day, nicely folded.",
      'All tucked in. Everything still works, and nothing more is asked.',
      'Day done. The otters have the watch.',
      'Tucked in. Tomorrow can wait its turn.',
      'All tucked in. The lanterns know what to do.',
      "That's plenty for one day. The sea agrees.",
      'Tucked in, corners and all.',
      'All tucked in. The Raft will rock itself from here.',
      'Day done. Someone has already stolen the blanket.',
    ],
    calm: 'Done for today. Everything still works.',
  },

  // ---- empty places: what lives here, and one way to start ---------------------------------------------
  'empty.inbox.title': { text: 'Bottles land here', calm: 'Your messages arrive here' },
  'empty.inbox.body': {
    text: 'Notes, turns and small surprises wash up on this shelf.',
    calm: 'Notes, turns and small surprises show up on this page.',
  },
  'empty.waiting.title': { text: 'Clear water', calm: 'All clear' },
  'empty.waiting.body': 'When something needs a tap, it shows up here.',
  'empty.feed.title': { text: 'The Wake starts here', calm: 'Your shared moments' },
  'empty.feed.body': {
    text: 'Things you two do leave a trail. One small thing starts it.',
    solo: 'Things you do on the Raft leave a trail. One small thing starts it.',
    calm: 'What you do here shows up on this page. One small thing starts it.',
  },
  'empty.search.title': 'Try another word',
  'empty.search.body': 'Search looks at names and tags, so shorter usually works.',
  'empty.matches.title': { text: 'A fresh table', calm: 'Your games show up here' },
  'empty.matches.body': 'Start a game and it will keep your place here.',
  'empty.keepsakes.title': { text: 'A shelf for good things', calm: 'Your keepsakes' },
  'empty.keepsakes.body': {
    text: 'Keepsakes settle here as you go. The first one tends to find you.',
    calm: 'Things worth keeping are saved here as you go.',
  },
  'empty.photos.title': { text: 'Pictures hang here', calm: 'Your photos' },
  'empty.photos.body': 'Add one you like. It can be blurry and still count.',
  'empty.list.title': { text: 'A clean slate', calm: 'Your list starts here' },
  'empty.list.body': {
    text: 'Add the first thing and it appears on every phone aboard.',
    calm: 'Add the first thing. It shows on every phone that shares this list.',
  },
  'empty.generic.title': { text: 'Room to float', calm: 'This page fills up' },
  'empty.generic.body': {
    text: 'This spot fills up as you use it. Start anywhere.',
    calm: 'Things show up here as you use it. Start anywhere.',
  },

  // ---- loading: only after 400 ms ----------------------------------------------------------------------
  'loading': {
    text: [
      'Paddling over…',
      'Fetching it from the Raft…',
      'Untangling the kelp…',
      'Shaking off the water…',
      'Looking under the good rock…',
      'Asking a passing crab…',
      'Drying the paws first…',
    ],
    calm: 'One moment…',
  },

  // ---- no signal: what is safe, then what happens next -------------------------------------------------
  'offline.chip': { text: 'At sea', calm: 'No signal' },
  'offline.chip.aria': {
    text: 'At sea. This phone has no signal, and everything here is saved.',
    calm: 'No signal on this phone. Everything here is saved.',
  },
  'offline.saved': {
    text: "Saved here. It will sail when you're back in range.",
    calm: "Saved on this phone. It will send when there's a signal.",
  },
  'offline.needs': {
    text: 'This one needs the Raft. It will be here when the signal is.',
    calm: 'This one needs a signal. It will be here when there is one.',
  },
  'offline.back': { text: "Back in range. Everything's caught up.", calm: "Back online. Everything's up to date." },
  'offline.queue': {
    text: '{n} {n|thing is|things are} waiting to sail.',
    calm: '{n} {n|thing is|things are} saved and will send later.',
  },
  'offline.live': {
    text: 'Live play needs you both here. Set it up and {partner} can join from the inbox.',
    solo: 'Live play needs two. You can still set the table.',
  },
  'offline.photo': {
    text: 'The photo is safe on this phone. It will sail with the next signal.',
    calm: "The photo is safe on this phone. It will send when there's a signal.",
  },

  // ---- errors: what happened, what is safe, one thing to do ---------------------------------------------
  'error.generic': "That didn't work this time. Nothing was lost.",
  'error.send': {
    text: "That didn't reach the Raft. It's saved here and will try again.",
    calm: "That didn't send. It's saved here and will try again.",
  },
  'error.load': "This didn't load. Pull down to try again.",
  'error.conflict': "You both moved at once. Here's the latest.",
  'error.photo': {
    text: 'That photo is a bit big for the Raft. A smaller one will fit.',
    calm: 'That photo is too big to send. A smaller one will fit.',
  },
  'error.code': {
    text: "That code doesn't match a Raft. Check the six characters and try again.",
    calm: "That code didn't match. Check the six characters and try again.",
  },
  'error.codeOld': {
    text: 'That code has been retired. A fresh one takes a few seconds to make.',
    calm: 'That code is no longer in use. A new one takes a few seconds to make.',
  },
  'error.full': { text: 'This Raft already has two aboard.', calm: 'This shared space already has two people in it.' },
  'error.storage': 'This phone is short on space. What you have is safe, and clearing some room helps.',
  'error.permission': 'Your phone is keeping this switched off. You can change that in its own settings.',

  // ---- toasts ------------------------------------------------------------------------------------------
  'toast.saved': { text: ['Saved.', 'Tucked away.'], calm: 'Saved.' },
  'toast.sent': { text: ['Sent.', 'Off it floats.', 'Away it goes.'], calm: 'Sent.' },
  'toast.sentFor': {
    text: 'Saved for when {partner} surfaces.',
    solo: 'Saved for later.',
    calm: 'Saved. It can be opened any time.',
  },
  'toast.undone': { text: ['Undone.', 'Back as it was.'], calm: 'Undone.' },
  'toast.copied': 'Copied.',
  'toast.added': { text: ['Added.', 'On it goes.'], calm: 'Added.' },
  'toast.removed': 'Removed.',
  'toast.deleted': { text: 'Deleted for both of you.', solo: 'Deleted.' },
  'toast.gift': {
    text: 'Wrapped and on its way to {partner}.',
    solo: 'Wrapped and saved for later.',
    calm: 'Your gift is saved.',
  },
  'toast.turn': { text: 'Move made. Over to {partner}.', solo: 'Move made.' },
  'toast.both': 'You both did that today. A Pearl for the Raft.',
  'toast.firstTry': { text: 'First go at {feature}. Nice.', calm: 'First time in {feature}.' },
  'toast.shared': { text: 'Shared with {partner}.', solo: 'Shared on the Raft.' },
  'toast.private': { text: "Just for you. {partner} can't see this.", solo: 'Just for you.' },
  'toast.updated': 'All up to date.',
  'toast.restored': { text: 'Back where it was.', calm: 'Restored.' },

  // ---- rewards -----------------------------------------------------------------------------------------
  'reward.shells': '+{n} {n|Shell|Shells}',
  'reward.shells.aria': 'Plus {n} {n|Shell|Shells}',
  'reward.pearls': '+{n} {n|Pearl|Pearls}',
  'reward.pearls.aria': 'Plus {n} {n|Pearl|Pearls}',
  'reward.bond': '+{n} Bond',
  'reward.bond.aria': 'Plus {n} Bond',
  'reward.resting.chip': { text: 'Resting until morning', calm: 'More in the morning' },
  'reward.resting.body': {
    text: "You've gathered plenty today. Shells start again in the morning, and everything still works.",
    calm: "You've gathered plenty today. There's more in the morning, and everything still works.",
  },
  'reward.pair.half': "Half a pair. The Pearl lands when you've both done one.",
  'reward.pair.done': 'Pair complete. +1 Pearl for the Raft.',
  'reward.spent': 'Spent {n} {n|Shell|Shells}. Undo is here for 10 minutes.',
  'reward.spentPearls': 'Spent {n} {n|Pearl|Pearls} from the purse. Undo is here for 10 minutes.',

  // ---- level-ups and milestones: the fact, then one line for both ---------------------------------------
  'level.title': 'Bond level {n}',
  'level.line': {
    text: [
      'The Raft rides a little higher.',
      'You two keep building something good.',
      'Another knot in the rope. A good one.',
      'More room on the Raft, somehow.',
      'Same two otters, slightly grander raft.',
      'All those small things you two do add up.',
    ],
    solo: [
      'The Raft rides a little higher.',
      'Another knot in the rope. A good one.',
      'More room on the Raft, somehow.',
    ],
    calm: 'Everything you do here adds up.',
  },
  'level.opened': 'New on the Raft: {thing}.',
  'level.gift': 'It comes with {n} {n|Pearl|Pearls} for the purse.',
  'milestone.days.title': '{n} {n|Together Day|Together Days}',
  'milestone.days.line': '{n} {n|day|days} you both showed up. Not in a row. Just yours.',
  'milestone.days.first.title': 'Your first Together Day',
  'milestone.days.first.line': 'You were both here today. That one is yours for good.',
  'milestone.keystone': { text: 'Keystone set: {title}', calm: 'Achievement: {title}' },
  'milestone.keystone.line': {
    text: [
      'You two put that one there.',
      'Set in place, and staying there.',
      'A solid one. The otters have tested it.',
      'One more stone in the harbour wall.',
    ],
    solo: [
      'Set in place, and staying there.',
      'A solid one. The otters have tested it.',
      'One more stone in the harbour wall.',
    ],
    calm: 'It is yours to keep.',
  },
  'milestone.set.title': 'Set complete: {title}',
  'milestone.set.line': {
    text: 'Every last piece, found between you.',
    solo: 'Every last piece, found.',
    calm: 'You have every piece.',
  },
  'milestone.raftDay': {
    text: 'Raft Day. {n} {n|month|months} afloat.',
    calm: '{n} {n|month|months} of sharing this space.',
  },
  'milestone.raftDay.line': [
    'Same Raft, same two, still floating.',
    'Another month of you two on one small Raft.',
    'The otters suggest a snack to mark it.',
    'Still the best patch of sea around.',
  ],
  'milestone.year.title': '{n} {n|year|years} on the Raft',
  'milestone.year.line': 'Every season, with you two in it.',

  // ---- notices: composed on the sender's phone for the recipient, stored as written ---------------------
  'notice.turn.move.title': 'Your turn in {game}',
  'notice.turn.move.body': '{sender} made a move.',
  'notice.turn.bundle.title': '{n} {n|thing|things} waiting on the Raft',
  'notice.turn.reveal.title': 'Both answers are in',
  'notice.turn.reveal.body': 'Open them together or on your own.',
  'notice.partner.gift.title': '{sender} left you something',
  'notice.partner.note.title': 'A note from {sender}',
  'notice.partner.touch.title': '{sender} sent a {touch}',
  'notice.partner.photo.title': '{sender} shared a photo',
  'notice.partner.invite.title': 'An invitation from {sender}',
  'notice.partner.invite.body': 'A seat at {game}, whenever it suits you.',
  'notice.app.bottle.title': 'The daily bottle',
  'notice.app.voyage.title': 'The otters are back',
  'notice.app.voyage.body': 'They brought a story and a find.',
  'notice.app.report.title': 'A new Tide Report',
  'notice.app.report.body': 'Three small cards about the week you two had.',
  'notice.app.quiet.title': 'The Cove is here whenever you like',
  'notice.app.quiet.body': 'No rush. Everything is as you left it.',
  'notice.app.joined.title': '{sender} joined the Raft',
  'notice.app.joined.body': 'Your Raft has two now. 5 Pearls to start you off.',

  // ---- feed lines: the Wake, read by both, later ---------------------------------------------------------
  'feed.bothIn': 'We both showed up. That makes {n} {n|Together Day|Together Days}.',
  'feed.bottle': '{name} left a bottle.',
  'feed.match': '{a} and {b} finished a match of {game}.',
  'feed.coop': 'We cleared level {n} of {game} together.',
  'feed.level': 'We reached Bond level {n}.',
  'feed.list': '{name} ticked off the last thing on {list}.',
  'feed.pawHold': 'We held paws.',
  'feed.firstTry': '{name} tried {feature} for the first time.',
  'feed.photos': '{name} added {n} {n|photo|photos} to {album}.',
  'feed.question': 'We answered a question.',
  'feed.keystone': 'We set a Keystone: {title}.',
  'feed.set': 'We finished a set: {title}.',
  'feed.voyage': 'The otters came home with a story.',
  'feed.joined': '{name} came aboard. The Raft has two.',
  'feed.raftDay': 'Raft Day. We are {n} {n|month|months} afloat.',

  // ---- otters: narrated, present tense, never in need -----------------------------------------------------
  'otter.idle': [
    '{otter} is napping on the dock.',
    '{otter} is cracking something open on {their} belly.',
    '{otter} found a good pebble and keeps showing it off.',
    '{otter} is floating on {their} back, entirely unbothered.',
    '{otter} is grooming with great seriousness.',
    '{otter} tidied the Cove. Sort of.',
    '{otter} waved at a passing gull.',
    '{otter} is juggling two pebbles and an idea.',
    '{otter} is wearing kelp as a scarf and means it.',
    '{otter} is sorting rocks by a system only otters know.',
  ],
  'otter.both': [
    'Both otters are holding paws. Standard procedure.',
    'The otters are sharing a snack, almost evenly.',
    'Two otters, one very small wave. They are pleased with it.',
  ],
  'otter.back': [
    '{otter} had a long nap and is up now.',
    '{otter} is up from a very good nap.',
    '{otter} is stretching after a nap of real quality.',
  ],

  // ---- solo float: nobody has joined yet, and nothing is lacking -------------------------------------------
  'solo.invite.chip': { text: 'Room for one more', calm: 'Invite your person' },
  'solo.invite.body': {
    text: 'Your tide code is ready whenever your person is.',
    calm: 'Your invite code is ready whenever your person is.',
  },
  'solo.saved': { text: 'Saved for when your Raft has two.', calm: 'Saved until there are two of you here.' },
  'solo.play': {
    text: 'Play a stand-in for now. The table keeps.',
    calm: 'Play against the app for now. Your place is kept.',
  },
  'solo.pearls': 'Pearls arrive with your person. Shells are yours already.',
  'solo.basket': {
    text: 'Leave something in the welcome basket for them to find.',
    calm: 'Leave something here for them to find.',
  },
  'solo.live': 'This one is for two. You can still look around.',
  'solo.days': {
    text: 'Together Days begin when your Raft has two.',
    calm: 'Shared days are counted once there are two of you.',
  },

  // ---- confirmations: plain ----------------------------------------------------------------------------------
  'confirm.delete.title': { text: 'Delete this for both of you?', solo: 'Delete this?' },
  'confirm.delete.body': { text: "It leaves both phones. This can't be undone.", solo: "This can't be undone." },
  'confirm.leave.title': 'Leave this screen?',
  'confirm.leave.body': "What you've typed won't be saved.",
  'confirm.spend.title': 'Spend {n} {n|Pearl|Pearls} from the purse?',
  'confirm.spend.body': {
    text: 'The purse belongs to you both. You can undo this for 10 minutes.',
    solo: 'You can undo this for 10 minutes.',
  },
  'confirm.reveal.title': 'Share this now?',
  'confirm.reveal.body': "Once it's shared, it stays shared.",

  // ---- calm screens: plain words, short sentences, a way out ----------------------------------------------------
  'calm.open': 'Take your time. Nothing here is scored, and nothing is shared unless you choose.',
  'calm.private': 'Only you can see this.',
  'calm.stop': 'You can stop at any point.',
  'calm.done': "That's saved.",
  'calm.pause': 'Paused. It will be here.',
  'calm.breathe': 'Slow breathing helps many people settle. Go at your own pace.',
  'calm.hardDay': 'Rough days happen. The Raft asks nothing of you today.',
  'calm.support':
    "This app can't see how you're doing and can't replace real support. If things feel unsafe or too heavy, a doctor, a counsellor or a local support line is the right next step.",

  // ---- the economy, in three fixed lines ------------------------------------------------------------------------
  'explain.shells': 'Shells come from anything either of you does.',
  'explain.pearls': 'Pearls come from things you both do.',
  'explain.bond': 'Bond grows from all of it.',
} as const satisfies Record<string, Entry>;
