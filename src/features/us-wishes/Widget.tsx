// The home card (spec 7): the first of five things that is true. Never a wish, never anything of the stash, and it
// writes nothing.
import type { ReactElement } from 'react';
import { ChevronRight } from 'lucide-react';
import { go, link } from '@/core/nav';
import { dailySeed } from '@/core/gamekit';
import { now } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { Skeleton } from '@/core/ui';
import { useUs } from '@/kits/us-common-kit';
import { DAY_MS, FEATURE, KEY } from './constants';
import { CATEGORY } from './content/categories';
import { COPY } from './copy';
import { useDreams, useGifts } from './hooks';
import { askedOfMe, pickSpotlight } from './logic/dreams';
import { isUnwrapped } from './logic/gift';
import { routes } from './refs';

const NEW_DAYS = 3;

export default function Widget(): ReactElement {
  const { me, partner, today } = useUs();
  const { all, open, loading } = useDreams();
  const { gifts } = useGifts();
  const [notMe] = useMySetting<Record<string, number>>(KEY.notMe, {});
  const [opened] = useMySetting<Record<string, number>>(KEY.unwrapped, {});
  if (loading && all.length === 0) return <Skeleton variant="text" lines={2} />;
  const name = partner?.name ?? COPY.partner;
  const at = now();
  const pick = ((): { icon: string; text: string; to: string } => {
    const asked = partner && askedOfMe(all, me.id, notMe, at);
    if (asked) return { icon: '✨', text: COPY.asked(name, asked.data.title), to: routes.dream(asked.id) };
    const gift = gifts.find((g) => !isUnwrapped(g.id, g.data, me.id, opened));
    if (gift) return { icon: '🎁', text: `${name} has a story for you`, to: routes.gift(gift.id) };
    const fresh = partner && open.filter((r) => r.data.by === partner.id && r.data.wants[me.id] === undefined && at - r.data.createdAt < NEW_DAYS * DAY_MS).sort((a, b) => b.data.createdAt - a.data.createdAt)[0];
    if (fresh) return { icon: CATEGORY[fresh.data.cat].emoji, text: `New from ${name}: ${fresh.data.title}`, to: routes.dream(fresh.id) };
    // The same seed on both phones, and nobody's recent picks: one dream of the day for two.
    const daily = pickSpotlight(open, { at: Date.parse(`${today}T12:00:00Z`), seed: dailySeed(FEATURE), recent: [] });
    if (daily) return { icon: CATEGORY[daily.data.cat].emoji, text: `What about: ${daily.data.title}?`, to: routes.dream(daily.id) };
    return { icon: '🌠', text: "What's one thing you'd love to do someday?", to: routes.add };
  })();
  return (
    <button type="button" className="flex min-h-11 w-full items-center gap-3 text-left active:opacity-70" onClick={() => go(link(FEATURE, pick.to))}>
      <span aria-hidden="true" className="text-2xl">{pick.icon}</span>
      <span className="line-clamp-2 min-w-0 flex-1 font-bold break-words text-ink">{pick.text}</span>
      <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-ink-3" />
    </button>
  );
}
