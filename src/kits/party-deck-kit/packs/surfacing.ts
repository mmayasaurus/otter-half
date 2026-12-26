// Surfacing closers: 60 light or appreciative last cards. Written for this kit.
// Ids are permanent: fix wording with `rev`, withdraw with `retired`, never renumber or reuse.
import type { Card, CardTags, Mood } from '../types';

type Closer = Card<{ text: string }>;
type Extra = Pick<CardTags, 'setting' | 'needs'> & { heat?: 1; depth?: 2; rev?: number };

let next = 0;
/** The number is spelled out in every row and checked, so a row can never slide onto another id. */
function card(category: string, no: number, mood: Mood[], text: string, extra: Extra = {}): Closer {
  if (no !== ++next) throw new Error(`surfacing: expected ${next}, found ${no}`);
  const { heat = 0, depth = 1, setting = 'anywhere', ...rest } = extra;
  return { id: `surf-${String(no).padStart(4, '0')}`, text, category, depth, heat, mood, minutes: 1, setting, ...rest };
}

const thanks = (no: number, mood: Mood[], text: string, extra?: Extra) => card('thanks', no, mood, text, extra);
const ahead = (no: number, mood: Mood[], text: string, extra?: Extra) => card('ahead', no, mood, text, extra);
const silly = (no: number, mood: Mood[], text: string, extra?: Extra) => card('silly', no, mood, text, extra);
const tiny = (no: number, mood: Mood[], text: string, extra?: Extra) => card('tiny-plan', no, mood, text, extra);

export const cards: Closer[] = [
  thanks(1, ['grateful'], 'Name one small thing your partner did lately that you never got round to thanking them for.'),
  thanks(2, ['grateful', 'romantic'], 'Finish this: "One thing I like about us is…"'),
  thanks(3, ['grateful'], 'Trade one compliment each. Specific beats grand.'),
  ahead(4, ['cozy'], 'What is the next small thing you are looking forward to?'),
  ahead(5, ['playful'], 'Pick the snack for next time we do this.'),
  silly(6, ['silly'], 'If tonight had a name, like a ship, what would it be?'),
  silly(7, ['silly'], 'Give this conversation a one-line review, as if it were a film.'),
  tiny(8, ['cozy'], 'Choose one thing to do in the next ten minutes that is just for the two of you.'),

  thanks(9, ['grateful'], 'Tell your partner about a moment this week when you were glad they were around.', { depth: 2 }),
  thanks(10, ['grateful', 'cozy'], 'Which everyday habit of your partner quietly makes your life easier?'),
  thanks(11, ['romantic'], 'Say what your partner looks like when they are happy.', { heat: 1 }),
  thanks(12, ['grateful'], 'Thank your partner for something they would never expect thanks for.'),
  thanks(13, ['nostalgic', 'grateful'], 'Pick a kindness your partner did long ago that you still think about.', { needs: ['shared-history'], depth: 2 }),
  thanks(14, ['grateful'], 'Name a skill your partner has that you would happily borrow for a day.'),
  thanks(15, ['reflective'], 'Offer one thing you heard tonight that you would like to remember.', { depth: 2 }),
  thanks(16, ['grateful', 'playful'], 'Award your partner a small, very specific medal and read out the inscription.'),
  thanks(17, ['cozy'], 'What does your partner do that makes a room feel warmer?'),
  thanks(18, ['grateful'], 'Tell them about a time they made a dull day better.'),
  thanks(19, ['romantic', 'grateful'], 'Finish this: "I feel lucky when you…"', { heat: 1, depth: 2 }),
  thanks(20, ['grateful'], 'Name something you have learned from your partner without them noticing.', { depth: 2 }),
  thanks(21, ['playful', 'grateful'], 'Describe your partner in three kind words, one of them unusual.'),
  thanks(22, ['cozy', 'grateful'], 'Say thank you for one thing about today, however small.'),
  thanks(23, ['nostalgic'], 'Choose a photo you would both smile at, and say what you love about it.', { needs: ['shared-history'] }),
  thanks(24, ['grateful'], 'What is something your partner cares for that you admire?'),
  thanks(25, ['romantic'], 'Say your partner’s name the way you say it when you are pleased to see them.', { heat: 1 }),

  ahead(26, ['dreamy'], 'Describe one perfect ordinary morning you would like to have soon.'),
  ahead(27, ['adventurous'], 'Name a place within an hour of here that you two should visit.'),
  ahead(28, ['cozy'], 'Choose the soup, blanket or film for the next rainy evening.'),
  ahead(29, ['playful'], 'What should the pair of you celebrate next, even if it is tiny?'),
  ahead(30, ['dreamy', 'romantic'], 'Tell your partner one thing you hope you are still doing together in ten years.', { depth: 2 }),
  ahead(31, ['adventurous'], 'Pick something neither of you has tried, and a month to try it in.'),
  ahead(32, ['cozy'], 'If next weekend had one spare hour, how would you spend it?'),
  ahead(33, ['romantic'], 'Invite your partner on a date with one sentence and no details.', { heat: 1 }),
  ahead(34, ['playful'], 'Decide on a word that will make you both laugh tomorrow.'),
  ahead(35, ['nostalgic'], 'Which lovely thing you have done before deserves a second go?', { needs: ['shared-history'] }),
  ahead(36, ['dreamy'], 'What season are you most ready for, and what will you do first?'),
  ahead(37, ['cozy', 'playful'], 'Name a meal you would like the two of you to get good at.'),
  ahead(38, ['reflective'], 'Pick a question from tonight that you would enjoy coming back to.'),

  silly(39, ['silly'], 'Say goodnight as if you were a retired sea captain. Good morning also works.'),
  silly(40, ['silly', 'playful'], 'What sound should play whenever the two of you finish something?'),
  silly(41, ['silly'], 'Describe the last ten minutes using only food.'),
  silly(42, ['playful'], 'Between you, compose a farewell speech for this card. One sentence each.'),
  silly(43, ['silly'], 'If your sofa kept a diary, what would it write tonight?'),
  silly(44, ['silly'], 'Make up a proverb that sounds wise and means nothing at all.'),
  silly(45, ['playful'], 'Elect a mascot for this evening from the things you can see.'),
  silly(46, ['silly'], 'Which vegetable best sums up how relaxed you are?'),
  silly(47, ['playful', 'silly'], 'Draft the headline: "Local pair stays up slightly too late". What is the story?'),
  silly(48, ['silly'], 'Teach each other a wave that nobody else is allowed to use.'),
  silly(49, ['silly'], 'What would two otters say about how you spent this hour?'),
  silly(50, ['playful'], 'Name the dance move you would be, then refuse to demonstrate it.'),
  silly(51, ['silly', 'romantic'], 'Blow a kiss in the style of a cartoon villain.', { heat: 1 }),

  tiny(52, ['cozy'], 'Put the kettle on, or agree who will next time.', { setting: 'together' }),
  tiny(53, ['romantic', 'cozy'], 'Have one long hug before anybody picks up a phone again.', { setting: 'together', heat: 1 }),
  tiny(54, ['cozy'], 'Find one light in the distance together, from a window or from right where you are.', { setting: 'together', rev: 2 }),
  tiny(55, ['playful'], 'Hide a tiny note somewhere your partner will find it tomorrow.', { setting: 'together' }),
  tiny(56, ['cozy'], 'Send each other one last line about where you are, then sleep well.', { setting: 'apart', rev: 2 }),
  tiny(57, ['cozy'], 'Agree on a song, then both play it once the app is closed.'),
  tiny(58, ['grateful'], 'Before bed, tell someone else one nice thing about your partner.'),
  tiny(59, ['cozy', 'reflective'], 'Each pick one thing to leave undone until tomorrow, and mean it.'),
  tiny(60, ['romantic'], 'Say good night properly tonight: eyes, name, one kind sentence.', { heat: 1 }),
];
