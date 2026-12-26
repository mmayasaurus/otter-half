// The Home card (spec 3.11). It never shows a word anybody wrote, mine or theirs.
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { go, link } from '@/core/nav';
import { now, useCollection, useConnection, useMe, usePartner } from '@/core/sdk';
import { Otter } from '@/kits/pet-otter-kit';
import { ROUNDS, roundState } from './logic/rounds';
import { settleRounds } from './settle';
import { useOpenRound, useOpenedLeft, usePaidRound, useSeenLeftAt, useSeenRound, useShown } from './store';
import type { Who } from './store';
import { useThree } from './three';

function useLine(who: Who): { text: string; hint: string; to: string } {
  const { pick, sets } = useOpenRound(who);
  const { shown } = useShown();
  const [seenRound] = useSeenRound();
  const [seenAt] = useSeenLeftAt();
  const [opened] = useOpenedLeft();
  const { three } = useThree(who, 0);
  const { partner } = who;
  const both = sets.mine.find((m) => m.round > seenRound && roundState(m, sets.theirs.find((t) => t.round === m.round)) === 'both-open');
  if (both) return { text: 'Both sets are open', hint: 'Three Good Tides', to: `/tides/${both.round}` };
  if (partner && pick && sets.theirs.some((t) => t.round === pick.round)) return { text: `${partner.name} has set out three good tides`, hint: 'Yours to answer', to: '/tides/write' };
  const page = partner && shown.find((s) => s.by === partner.id && s.shownAt > seenAt && !opened.includes(s.id));
  if (page) return { text: `A page from ${partner.name}`, hint: 'Left for you', to: `/page/${page.id}` };
  return three ? { text: three[0].text, hint: 'A question for now', to: `/write/${three[0].id}` } : { text: 'A page of your own', hint: 'Reed Notes', to: '/' };
}

export default function Widget(): ReactNode {
  const me = useMe();
  const partner = usePartner();
  const { online } = useConnection();
  const { docs } = useCollection(ROUNDS);
  const [paidRound, setPaidRound] = usePaidRound();
  const line = useLine({ me, partner });
  // A sealed set of mine opens on my next visit to the app, not only to this module.
  useEffect(() => {
    void settleRounds({ now: now(), paidRound, setPaidRound });
  }, [online, docs, paidRound, setPaidRound]);
  return (
    <button type="button" className="flex min-h-16 w-full items-center gap-3 text-left" onClick={() => go(link('pet-journal', line.to))}>
      <Otter memberId={me.id} pose="sit" size={60} animate={false} label="Your otter" />
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 block font-bold leading-snug text-ink">{line.text}</span>
        <span className="block truncate text-sm text-ink-2">{line.hint}</span>
      </span>
    </button>
  );
}
