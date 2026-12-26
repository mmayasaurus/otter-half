// The "what they see" map (spec 6.2): 36 sentences. Second person, present tense, says what is seen and never judges
// a choice. Kept apart from strings.ts so the whole map can be read in one go; the same lint runs over both.
import { defineStrings } from '@/core/copy';
import type { PrivacyTopic, ShareLevel } from '../types';

export const MAP_STRINGS = {
  'topic.mood.private': 'Your check-ins stay with you. {partner} sees nothing about them.',
  'topic.mood.private.solo': 'Your check-ins stay with you. Your partner sees nothing about them.',
  'topic.mood.summary': '{partner} sees the sea state you picked, like "a bit choppy". Not your words.',
  'topic.mood.summary.solo': 'Your partner sees the sea state you picked, like "a bit choppy". Not your words.',
  'topic.mood.full': '{partner} sees the sea state and your feeling word, on check-ins you share.',
  'topic.mood.full.solo': 'Your partner sees the sea state and your feeling word, on check-ins you share.',
  'topic.goals.private': 'Your goals and habits stay with you, counts included.',
  'topic.goals.summary': '{partner} sees that you tended a few things today, not which ones.',
  'topic.goals.summary.solo': 'Your partner sees that you tended a few things today, not which ones.',
  'topic.goals.full': '{partner} sees the goals you tend and when one is done, except those you mark private.',
  'topic.goals.full.solo': 'Your partner sees the goals you tend and when one is done, except those you mark private.',
  'topic.journal.private': "Your pages are yours. {partner} can't see that you wrote.",
  'topic.journal.private.solo': "Your pages are yours. Your partner can't see that you wrote.",
  'topic.journal.summary': '{partner} sees that you wrote a page, with no title and no words.',
  'topic.journal.summary.solo': 'Your partner sees that you wrote a page, with no title and no words.',
  'topic.journal.full': "{partner} sees a page's title, and its words only when you share that page yourself.",
  'topic.journal.full.solo': "Your partner sees a page's title, and its words only when you share that page yourself.",
  'topic.play.private': 'Your solo games stay with you, scores and bests included.',
  'topic.play.summary': '{partner} sees that you played, not what or how it went.',
  'topic.play.summary.solo': 'Your partner sees that you played, not what or how it went.',
  'topic.play.full': '{partner} sees which games you play on your own, with your scores and bests.',
  'topic.play.full.solo': 'Your partner sees which games you play on your own, with your scores and bests.',
  'topic.presence.private': 'Your otter naps unless you two are in something live together.',
  'topic.presence.summary': "{partner} sees whether you're here. Nothing more.",
  'topic.presence.summary.solo': "Your partner sees whether you're here. Nothing more.",
  'topic.presence.full': "{partner} sees that you're here and roughly which part of the app you're in, never a time.",
  'topic.presence.full.solo': "Your partner sees that you're here and roughly which part of the app you're in, never a time.",
  'topic.purchases.private': 'What you spend Shells on stays with you.',
  'topic.purchases.summary': '{partner} sees that you picked up something new, not what or for how much.',
  'topic.purchases.summary.solo': 'Your partner sees that you picked up something new, not what or for how much.',
  'topic.purchases.full': '{partner} sees what you picked up, never what it cost.',
  'topic.purchases.full.solo': 'Your partner sees what you picked up, never what it cost.',

  'always.1': 'Chat and the notes you send.',
  'always.2': 'Shared lists and plans.',
  'always.3': 'Anything you play together.',
  'always.4': 'Both otters and the Cove.',
  'always.5': 'Together Days and the Tide Chart.',
  'always.6': 'Pearls and your Bond level.',
  'always.7': 'Your name and colour.',
  'always.8': "Whether you've gone ashore.",

  'only.1': 'Your Pace.',
  'only.2': 'Your notification choices and quiet tide.',
  'only.3': 'Drafts, and sealed answers until they open.',
  'only.4': 'What you searched for and opened lately.',
  'only.5': 'Which phones you use and when you last opened the app.',
  'only.6': 'Your Raft key, and the codes you make to link another device.',
  'only.7': 'Your personal Keystones, unless you tap Show on one.',

  'nobody.1': 'No ads and nothing sold.',
  'nobody.2': 'Nothing about how you use the app leaves your phones.',
  'nobody.3': 'No accounts and no email. The two of you are the only members.',
} as const;

const line = defineStrings(MAP_STRINGS);

/** What the partner sees for a topic at a level, as one sentence. */
export function topicLine(topic: PrivacyTopic, level: ShareLevel, partner: string | null): string {
  return line(`topic.${topic}.${level}`, { partner });
}

const run = (prefix: 'always' | 'only' | 'nobody', count: number): readonly string[] =>
  Object.freeze(Array.from({ length: count }, (_, i) => MAP_STRINGS[`${prefix}.${i + 1}` as keyof typeof MAP_STRINGS]));

export const ALWAYS_SHARED = run('always', 8);
export const NEVER_SHARED = run('only', 7);
export const NOBODY_ELSE = run('nobody', 3);
