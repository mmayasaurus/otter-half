import type { FamilyDef, KeepDef } from '@/kits/rpg-engine';

export const families: FamilyDef[] = [
  { id: 'ravels', name: 'Ravels', behavior: 'repeat-lock', blurb: 'Rope that has been overthinking.', shape: 'le-ravels', keepId: 'keep-good-length', homeChapters: ['ch0', 'ch1'] },
  { id: 'left-behinds', name: 'Left-Behinds', behavior: 'flees-unless-cornered', blurb: 'Things that somebody put down for a minute.', shape: 'le-left-behinds', keepId: 'keep-claim-ticket', homeChapters: ['ch0', 'ch8'] },
  { id: 'murmurs', name: 'Murmurs', behavior: 'mimic', blurb: 'What was said, minus what was meant.', shape: 'le-murmurs', keepId: 'keep-true-word', homeChapters: ['ch2'] },
  { id: 'squalls', name: 'Squalls', behavior: 'weather', blurb: 'Small weather with large feelings.', shape: 'le-squalls', keepId: 'keep-fair-weather', homeChapters: ['ch1', 'ch3'] },
  { id: 'clingers', name: 'Clingers', behavior: 'cling', blurb: 'They took hold once and it went well, so they stayed.', shape: 'le-clingers', keepId: 'keep-sturdy-patch', homeChapters: ['ch1', 'ch3'] },
  { id: 'dawdles', name: 'Dawdles', behavior: 'dawdle', blurb: 'Not lazy. Simply between moments.', shape: 'le-dawdles', keepId: 'keep-now-stamp', homeChapters: ['ch5'] },
  { id: 'reruns', name: 'Reruns', behavior: 'adapts', blurb: 'The same conversation, back by its own request.', shape: 'le-reruns', keepId: 'keep-fresh-idea', homeChapters: ['ch6'] },
  { id: 'tin-things', name: 'Tin Things', behavior: 'fuse', blurb: 'Wound up by somebody, some time ago, and still going.', shape: 'le-tin-things', keepId: 'keep-spare-part', homeChapters: ['ch4'] },
];

export const keeps: KeepDef[] = [
  { id: 'keep-good-length', name: 'A Good Length', line: 'A good length of spare line, coiled and pleased with itself.', dropId: 'spare-line' },
  { id: 'keep-claim-ticket', name: 'Claim Ticket', line: 'A ticket with an owner on it. Somebody will be glad.', dropId: 'claim-ticket' },
  { id: 'keep-true-word', name: 'One True Word', line: 'One true word of local news, said plainly.', dropId: 'true-word' },
  { id: 'keep-fair-weather', name: 'Fair-Weather Token', line: 'A small brass sun. It hums when the sky clears.', dropId: 'fair-weather-token' },
  { id: 'keep-sturdy-patch', name: 'Sturdy Patch', line: 'It still holds on, but now it asks first.', dropId: 'sturdy-patch' },
  { id: 'keep-now-stamp', name: 'Stamp That Says NOW', line: 'A rubber stamp with one word on it, and no small print.', dropId: 'now-stamp' },
  { id: 'keep-fresh-idea', name: 'Fresh Idea', line: 'A thought nobody here has had before. Handle by the edges.', dropId: 'fresh-idea' },
  { id: 'keep-spare-part', name: 'Working Spare Part', line: 'It ticks quietly, and only when asked.', dropId: 'spare-part' },
];
