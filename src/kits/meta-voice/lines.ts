// The shared line bank (spec 6.2): words more than one module needs. Data only. Every line passes both
// lints (lines.test.ts). `solo` never names the partner; `calm` is the plain wording for quiet screens.
import type { Entry } from './types';

export const BANK = {
  // ---- greetings: by the member's own clock, no claims about anyone's day -----------------------------
  'greet.morning': [
    "Morning, {me}. The water's calm.",
    'Up with the tide, {me}.',
    'Morning, {me}. Nothing urgent. There never is.',
    'Good morning, {me}. The gulls started without us.',
  ],
  'greet.midday': [
    'Hello, {me}. Fine day for floating.',
    "Afternoon, {me}. The Cove's ticking along nicely.",
    'Hello, {me}. The sun is doing most of the work.',
    'Good to see you, {me}. Pull up a patch of water.',
  ],
  'greet.evening': [
    'Evening, {me}. The lanterns are on.',
    'Evening, {me}. The day can put its feet up.',
    'Good evening, {me}. The tide has clocked off.',
    'Evening, {me}. Soft light, slow water.',
  ],
  'greet.late': [
    "Still up, {me}? The otters won't tell.",
    "Late one, {me}. The water's quiet.",
    'Hello, {me}. Just you, the moon and one nosy crab.',
    'Night water, {me}. All the time in the world.',
  ],

  // ---- the end of a member's day -----------------------------------------------------------------------
  'tucked': [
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

  // ---- empty places: what lives here, and one way to start ---------------------------------------------
  'empty.inbox.title': 'Bottles land here',
  'empty.inbox.body': 'Notes, turns and small surprises wash up on this shelf.',
  'empty.waiting.title': 'Clear water',
  'empty.waiting.body': 'When something needs a tap, it shows up here.',
  'empty.feed.title': 'The Wake starts here',
  'empty.feed.body': {
    text: 'Things you two do leave a trail. One small thing starts it.',
    solo: 'Things you do on the Raft leave a trail. One small thing starts it.',
  },
  'empty.search.title': 'Try another word',
  'empty.search.body': 'Search looks at names and tags, so shorter usually works.',
  'empty.matches.title': 'A fresh table',
  'empty.matches.body': 'Start a game and it will keep your place here.',
  'empty.keepsakes.title': 'A shelf for good things',
  'empty.keepsakes.body': 'Keepsakes settle here as you go. The first one tends to find you.',
  'empty.photos.title': 'Pictures hang here',
  'empty.photos.body': 'Add one you like. It can be blurry and still count.',
  'empty.list.title': 'A clean slate',
  'empty.list.body': 'Add the first thing and it appears on every phone aboard.',
  'empty.generic.title': 'Room to float',
  'empty.generic.body': 'This spot fills up as you use it. Start anywhere.',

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
  'offline.chip': 'At sea',
  'offline.chip.aria': 'At sea. This phone has no signal, and everything here is saved.',
  'offline.saved': "Saved here. It will sail when you're back in range.",
  'offline.needs': 'This one needs the Raft. It will be here when the signal is.',
  'offline.back': "Back in range. Everything's caught up.",
  'offline.queue': '{n} {n|thing is|things are} waiting to sail.',
  'offline.live': {
    text: 'Live play needs you both here. Set it up and {partner} can join from the inbox.',
    solo: 'Live play needs two. You can still set the table.',
  },
  'offline.photo': 'The photo is safe on this phone. It will sail with the next signal.',

  // ---- errors: what happened, what is safe, one thing to do ---------------------------------------------
  'error.generic': "That didn't work this time. Nothing was lost.",
  'error.send': "That didn't reach the Raft. It's saved here and will try again.",
  'error.load': "This didn't load. Pull down to try again.",
  'error.conflict': "You both moved at once. Here's the latest.",
  'error.photo': 'That photo is a bit big for the Raft. A smaller one will fit.',
  'error.code': "That code doesn't match a Raft. Check the six characters and try again.",
  'error.codeOld': 'That code has been retired. A fresh one takes a few seconds to make.',
  'error.full': 'This Raft already has two aboard.',
  'error.storage': 'This phone is short on space. What you have is safe, and clearing some room helps.',
  'error.permission': 'Your phone is keeping this switched off. You can change that in its own settings.',

  // ---- toasts ------------------------------------------------------------------------------------------
  'toast.saved': { text: ['Saved.', 'Tucked away.'], calm: 'Saved.' },
  'toast.sent': { text: ['Sent.', 'Off it floats.', 'Away it goes.'], calm: 'Sent.' },
  'toast.sentFor': { text: 'Saved for when {partner} surfaces.', solo: 'Saved for later.' },
  'toast.undone': { text: ['Undone.', 'Back as it was.'], calm: 'Undone.' },
  'toast.copied': 'Copied.',
  'toast.added': { text: ['Added.', 'On it goes.'], calm: 'Added.' },
  'toast.removed': 'Removed.',
  'toast.deleted': { text: 'Deleted for both of you.', solo: 'Deleted.' },
  'toast.gift': { text: 'Wrapped and on its way to {partner}.', solo: 'Wrapped and saved for later.' },
  'toast.turn': { text: 'Move made. Over to {partner}.', solo: 'Move made.' },
  'toast.both': 'You both did that today. A Pearl for the Raft.',
  'toast.firstTry': 'First go at {feature}. Nice.',
  'toast.shared': { text: 'Shared with {partner}.', solo: 'Shared on the Raft.' },
  'toast.private': { text: "Just for you. {partner} can't see this.", solo: 'Just for you.' },
  'toast.updated': 'All up to date.',
  'toast.restored': 'Back where it was.',

  // ---- rewards -----------------------------------------------------------------------------------------
  'reward.shells': '+{n} {n|Shell|Shells}',
  'reward.shells.aria': 'Plus {n} {n|Shell|Shells}',
  'reward.pearls': '+{n} {n|Pearl|Pearls}',
  'reward.pearls.aria': 'Plus {n} {n|Pearl|Pearls}',
  'reward.bond': '+{n} Bond',
  'reward.bond.aria': 'Plus {n} Bond',
  'reward.resting.chip': 'Resting until morning',
  'reward.resting.body':
    "You've gathered plenty today. Shells start again in the morning, and everything still works.",
  'reward.pair.half': "Half a pair. The Pearl lands when you've both done one.",
  'reward.pair.done': 'Pair complete. +1 Pearl for the Raft.',
  'reward.spent': 'Spent {n} {n|Shell|Shells}. Undo is here for 10 minutes.',
  'reward.spentPearls': 'Spent {n} {n|Pearl|Pearls} from the purse. Undo is here for 10 minutes.',

  // ---- level-ups and milestones: the fact, then one line for both ---------------------------------------
  'level.title': 'Bond level {n}',
  'level.line': [
    'The Raft rides a little higher.',
    'You two keep building something good.',
    'Another knot in the rope. A good one.',
    'More room on the Raft, somehow.',
    'Same two otters, slightly grander raft.',
    'All those small things you two do add up.',
  ],
  'level.opened': 'New on the Raft: {thing}.',
  'level.gift': 'It comes with {n} {n|Pearl|Pearls} for the purse.',
  'milestone.days.title': '{n} Together Days',
  'milestone.days.line': '{n} days you both showed up. Not in a row. Just yours.',
  'milestone.days.first.title': 'Your first Together Day',
  'milestone.days.first.line': 'You were both here today. That one is yours for good.',
  'milestone.keystone': 'Keystone set: {title}',
  'milestone.keystone.line': [
    'You two put that one there.',
    'Set in place, and staying there.',
    'A solid one. The otters have tested it.',
    'One more stone in the harbour wall.',
  ],
  'milestone.set.title': 'Set complete: {title}',
  'milestone.set.line': 'Every last piece, found between you.',
  'milestone.raftDay': 'Raft Day. {n} {n|month|months} afloat.',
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
  'notice.turn.bundle.title': '{n} things waiting on the Raft',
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
  'feed.bothIn': 'We both showed up. That makes {n} Together Days.',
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
  'solo.invite.chip': 'Room for one more',
  'solo.invite.body': 'Your tide code is ready whenever your person is.',
  'solo.saved': 'Saved for when your Raft has two.',
  'solo.play': 'Play a stand-in for now. The table keeps.',
  'solo.pearls': 'Pearls arrive with your person. Shells are yours already.',
  'solo.basket': 'Leave something in the welcome basket for them to find.',
  'solo.live': 'This one is for two. You can still look around.',
  'solo.days': 'Together Days begin when your Raft has two.',

  // ---- confirmations: plain ----------------------------------------------------------------------------------
  'confirm.delete.title': 'Delete this for both of you?',
  'confirm.delete.body': "It leaves both phones. This can't be undone.",
  'confirm.leave.title': 'Leave this screen?',
  'confirm.leave.body': "What you've typed won't be saved.",
  'confirm.spend.title': 'Spend {n} {n|Pearl|Pearls} from the purse?',
  'confirm.spend.body': 'The purse belongs to you both. You can undo this for 10 minutes.',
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
