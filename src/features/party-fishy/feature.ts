// Manifest of Something Fishy: bluffing with facts, two truths and a fib, and a quick catch alone.
import { defineFeature } from '@/core/registry';
import { link } from '@/core/nav';

export default defineFeature({
  id: 'party-fishy',
  title: 'Something Fishy',
  tagline: "Hide your fib among Barnacle's",
  icon: '🐟',
  load: () => import('./App'),
  keywords: ['bluff', 'trivia', 'fake answers', 'facts', 'two truths and a lie', 'fib', 'party', 'quiz'],
  order: 14,
  shelf: 'party',
  models: ['async-turns', 'realtime', 'versus'],
  minutes: [1, 10],
  soloPlay: 'full',
  offlineSolo: true,
  tags: ['talk', 'quick', 'silly', 'word'],
  description: "A true fact with a word missing. You each write a fake, then hunt for the truth among your partner's bait and Barnacle's. Or tell two truths and one fib about yourself, and stake your fins on theirs.",
  quickActions: [{ id: 'deal', label: 'Deal fishy facts', icon: '🐟', link: link('party-fishy', '/new') }],
});
