// Home: the storybook page the couple opens to. A sky that follows the hour with the greeting written in it,
// both otters in the water, the shared purse on a plank at the shoreline, then what is waiting and what is on deck.
import { useMemo } from 'react';
import { Bell, ChevronRight, Settings } from 'lucide-react';
import { IconButton, cx, formatRelative, toast } from '@/core/ui';
import { celebrate, haptics, sfx } from '@/core/fx';
import { useMe, usePartner, useSpace } from '@/core/sdk';
import { useActivity, useInbox, useToday } from '@/core/services';
import { ShellBlocks, type Feature } from '@/core/registry';
import { go, link } from '@/core/nav';
import { useNow, usePartnerHere, useRecents, useVisibleFeatures } from '../hooks';
import { greeting, type DayPart } from '../logic/greeting';
import { resolveRecents } from '../logic/home';
import { targetOf, waitingForYou, waitingHeadline } from '../logic/inbox';
import { presenceLine } from '../logic/places';
import { HUBS } from '../logic/catalog';
import { BlockTitle, CATEGORY_STYLE, CountDot, FeatureIcon, TextAction } from '../parts/common';
import { TabIcon } from '../parts/icons';
import { OtterScene } from './OtterScene';
import { WalletPlank } from './WalletPlank';
import { Today, Widgets, WidgetsLoading } from './Widgets';
import { InstallCard, InviteCard } from './HomeCards';
import { sendWave } from './wave';

// In the dark theme every sky is a night sky; the warm tints turn muddy there.
const SKY: Record<DayPart, string> = {
  morning: 'bg-shell-soft dark:bg-cove-soft',
  afternoon: 'bg-cove-soft',
  evening: 'bg-accent-soft dark:bg-pearl-soft',
  night: 'bg-pearl-soft',
};

function Waiting({ features }: { features: Feature[] }) {
  const inbox = useInbox();
  const rows = useMemo(() => waitingForYou(inbox.items, 3), [inbox.items]);
  const unread = inbox.items.filter((i) => i.readAt == null);
  const turns = unread.filter((i) => i.kind === 'turn').length;
  if (rows.length === 0) return null;
  return (
    <section aria-label="Waiting for you">
      <BlockTitle action={<TextAction onClick={() => go('/inbox')}>Open inbox</TextAction>}>{waitingHeadline(turns, unread.length - turns)}</BlockTitle>
      <div className="flex flex-col gap-2">
        {rows.map(({ item, more }) => {
          const feature = features.find((f) => f.id === item.feature);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                void inbox.markRead(item.id);
                go(targetOf(item, features));
              }}
              className={cx(
                'flex min-h-14 w-full items-center gap-3 rounded-[1.1rem_1.5rem_1.2rem_1.6rem] border border-line px-3 py-2 text-left shadow-card transition-transform active:scale-[0.985]',
                item.kind === 'turn' ? 'bg-accent-soft' : 'bg-surface',
              )}
            >
              <FeatureIcon feature={feature ?? { icon: item.kind === 'nudge' ? '👋' : '💌', category: 'system' }} size={40} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-extrabold text-ink">{item.title}</span>
                <span className="block truncate text-sm text-ink-2">
                  {item.body || feature?.title || formatRelative(item.at)}
                  {more > 0 && ` and ${more} more`}
                </span>
              </span>
              <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-ink-3" />
            </button>
          );
        })}
      </div>
    </section>
  );
}

function JumpBackIn({ features }: { features: Feature[] }) {
  const recents = useRecents();
  const list = useMemo(() => resolveRecents(recents, features, 8), [recents, features]);
  if (list.length === 0) return null;
  return (
    <section aria-label="Jump back in">
      <BlockTitle>Jump back in</BlockTitle>
      <ul className="scrollbar-none -mx-4 flex snap-x gap-1 overflow-x-auto px-3 pb-1">
        {list.map((f) => (
          <li key={f.id} className="shrink-0 snap-start">
            <button type="button" onClick={() => go(link(f.id))} className="flex w-[5.1rem] flex-col items-center gap-1.5 rounded-control px-1 py-1.5 transition-transform active:scale-95">
              <FeatureIcon feature={f} size={56} />
              <span className="line-clamp-2 text-center text-[0.8rem] font-bold leading-tight text-ink">{f.title}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Shortcuts that features offer ("Add to a list"), a handful at most, from what is actually used first. */
function QuickActions({ features }: { features: Feature[] }) {
  const recents = useRecents();
  const actions = useMemo(() => {
    const rank = new Map(recents.map((r, i) => [r.id, i] as const));
    return features
      .filter((f) => f.status !== 'hidden' && f.contentTier !== 'spicy' && f.quickActions?.length)
      .sort((a, b) => (rank.get(a.id) ?? 99) - (rank.get(b.id) ?? 99))
      .flatMap((f) => f.quickActions!.slice(0, 2).map((a) => ({ ...a, key: `${f.id}:${a.id}` })))
      .slice(0, 6);
  }, [features, recents]);
  if (actions.length === 0) return null;
  return (
    <ul aria-label="Quick actions" className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
      {actions.map((a) => (
        <li key={a.key} className="shrink-0">
          <button type="button" onClick={() => go(a.link)} className="flex min-h-11 items-center gap-2 rounded-pill border border-line bg-surface px-3.5 font-bold text-ink shadow-card transition-transform active:scale-95">
            <span aria-hidden="true">{a.icon}</span>
            {a.label}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Four doorways into the hubs. Only while there is nothing personal to show yet: after that the tabs are enough. */
function Doorways() {
  return (
    <section aria-label="Where to first?">
      <BlockTitle>Where to first?</BlockTitle>
      <ul className="grid grid-cols-2 gap-3">
        {HUBS.map((hub, i) => (
          <li key={hub.id}>
            <button
              type="button"
              onClick={() => go(hub.path, { replace: true })}
              className={cx('flex h-full min-h-[8.6rem] w-full flex-col items-start rounded-card p-3.5 text-left transition-transform active:scale-[0.97]', CATEGORY_STYLE[hub.id].soft)}
              style={{ borderRadius: i % 2 ? '1.9rem 1.2rem 1.7rem 1.3rem' : '1.2rem 1.9rem 1.3rem 1.7rem' }}
            >
              <span className={CATEGORY_STYLE[hub.id].text}><TabIcon tab={hub.id} active /></span>
              <span className="mt-auto pt-3 font-display text-[1.15rem] font-semibold leading-tight text-ink">{hub.title}</span>
              <span className="mt-0.5 text-[0.82rem] leading-snug text-ink-2">{hub.blurb}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Latest({ features }: { features: Feature[] }) {
  const feed = useActivity(4);
  if (feed.length === 0) return null;
  return (
    <section aria-label="Lately">
      <BlockTitle action={<TextAction onClick={() => go('/activity')}>See all</TextAction>}>Lately on the Raft</BlockTitle>
      <ul className="flex flex-col gap-1">
        {feed.slice(0, 3).map((e) => (
          <li key={e.id}>
            <button type="button" onClick={() => go(targetOf({ id: e.id, feature: e.feature, title: '', link: e.link }, features))} className="flex min-h-12 w-full items-center gap-3 rounded-control px-1 py-1.5 text-left active:bg-surface-2">
              <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center text-xl">{e.icon ?? features.find((f) => f.id === e.feature)?.icon ?? '🌊'}</span>
              <span className="min-w-0 flex-1 leading-snug text-ink">{e.line.text}</span>
              <span className="shrink-0 text-[0.8rem] text-ink-3">{formatRelative(e.at)}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Home() {
  const me = useMe();
  const partner = usePartner();
  const space = useSpace();
  const presence = usePartnerHere();
  const inbox = useInbox();
  const today = useToday();
  const { features, loading } = useVisibleFeatures();
  const recents = useRecents();
  const time = useNow();
  const hello = greeting(new Date(time).getHours(), me.name, today + me.id);
  const personal = features.some((f) => f.widget && f.status !== 'hidden') || resolveRecents(recents, features, 1).length > 0;
  const here = partner ? presenceLine(partner.name, presence.online, presence.at, features) : null;

  const wave = (origin: Element) => {
    if (!partner) return;
    haptics.light();
    sfx.play('splash');
    celebrate('hearts', { origin });
    void sendWave(me, presence.online).then((outcome) => {
      if (outcome === 'live') toast(`You waved at ${partner.name}`, { icon: '👋' });
      else if (outcome === 'left') toast(`A wave is waiting for ${partner.name}`, { icon: '👋' });
      else toast(`${partner.name} already has your wave`, { icon: '👋' });
    });
  };

  return (
    <main className="h-full overflow-x-hidden overflow-y-auto overscroll-contain" data-screen="home">
      <header className={cx('relative', SKY[hello.part])}>
        <div className="relative z-10 flex items-start gap-1 px-4 pt-safe-3">
          <div className="min-w-0 flex-1 pt-1">
            <h1 className="font-display text-[1.75rem] font-semibold leading-[1.08] tracking-tight text-ink">{hello.title}</h1>
            <p className="mt-1 text-[0.95rem] leading-snug text-ink-2" data-testid="presence-line">
              {here && <span aria-hidden="true" className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-good align-baseline" />}
              {here ?? hello.aside}
            </p>
          </div>
          <span className="relative shrink-0">
            <IconButton label={inbox.unread > 0 ? `Inbox, ${inbox.unread} new` : 'Inbox'} icon={<Bell size={22} />} onClick={() => go('/inbox')} />
            <CountDot count={inbox.unread} className="pointer-events-none absolute top-0.5 right-0.5" />
          </span>
          <IconButton label="Settings" icon={<Settings size={22} />} onClick={() => go('/settings')} />
        </div>
        <OtterScene
          me={me}
          partner={partner}
          partnerOnline={presence.online}
          part={hello.part}
          onTapMe={() => go('/settings/profile')}
          onTapPartner={wave}
          onInvite={() => go('/invite')}
        />
      </header>
      <div className="relative z-10 mx-auto -mt-7 flex max-w-[34rem] flex-col gap-6 px-4 pb-8">
        <div>
          <WalletPlank />
          <p className="mt-2 px-1 text-center text-sm text-ink-3">{space.name}</p>
        </div>
        <ShellBlocks slot="home.top" />
        {!partner && <InviteCard />}
        <Waiting features={features} />
        <QuickActions features={features} />
        <Today features={features} />
        {loading && features.length === 0 && <WidgetsLoading />}
        <Widgets features={features} unread={inbox.unreadByFeature} recents={recents} />
        <ShellBlocks slot="home.cards" />
        <JumpBackIn features={features} />
        {!loading && !personal && <Doorways />}
        <InstallCard />
        <Latest features={features} />
        <ShellBlocks slot="home.bottom" />
      </div>
    </main>
  );
}
