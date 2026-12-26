import { link } from '@/core/nav';
import { defineFeature } from '@/core/registry';
import type { TodayItem } from '@/core/registry';
import { useCollection, useMe, usePartner } from '@/core/sdk';

const ID = 'word-squid-ink';

/** An unfinished note for me. Reads the mail as stored: this file loads at every start and must not pull in the kits. */
function useTodayItem(): TodayItem | null {
  const me = useMe();
  const partner = usePartner();
  const { docs } = useCollection<{ to?: string; pub?: unknown; finishedAt?: number }>(`${ID}.mail`);
  if (!partner) return null;
  const note = docs.findLast(({ data }) => data?.to === me.id && data.pub !== undefined && data.finishedAt === undefined);
  return note ? { id: 'note', label: `A note from ${partner.name}`, icon: '🦑', state: 'open', link: link(ID, `/note/${note.id}`), order: 40 } : null;
}

export default defineFeature({
  id: ID,
  title: 'Squid Ink',
  tagline: 'Notes for each other, sealed in ink.',
  icon: '🦑',
  load: () => import('./App'),
  widget: () => import('./Widget'),
  settings: () => import('./Settings'),
  todayItem: useTodayItem,
  quickActions: [
    { id: 'write', label: 'Write a note', icon: '✍️', link: link(ID, '/write') },
    { id: 'solo', label: 'Solo line', icon: '🐚', link: link(ID, '/solo') },
  ],
  keywords: ['word', 'cipher', 'message', 'note', 'letters', 'puzzle', 'secret', 'ink'],
  needsPartner: false,
  shelf: 'word',
  models: ['async-turns', 'versus'],
  minutes: [2, 10],
  soloPlay: 'full',
  offlineSolo: true,
  description:
    'Write each other a sentence and let a squid at it. It arrives as blanks with the tide coming in, or as a tidy paragraph of nonsense, and gets worked out letter by letter. With a hundred and fifty lines from the shore for quiet evenings.',
});
