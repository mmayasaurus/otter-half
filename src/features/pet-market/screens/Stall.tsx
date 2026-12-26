// Today's stall: the same eight things on both phones (spec 3.1).
import { ChevronRight, Heart, ShoppingBasket, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { floatText, haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { db } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { Button, Card, IconButton, ListRow, Screen, Section, Skeleton, Tabs, toast } from '@/core/ui';
import { useCoveSettings } from '@/kits/pet-cove-kit';
import { Otter, playOtterCall } from '@/kits/pet-otter-kit';
import { CATALOG } from '@/kits/pet-goods-kit';
import type { ItemId } from '@/kits/pet-goods-kit';
import { OfflineBanner, WalletPill } from '../components/bits';
import { KeeperSays } from '../components/Keeper';
import { PocketStrip } from '../components/PocketStrip';
import { StallGrid } from '../components/StallGrid';
import type { StallGridProps } from '../components/StallGrid';
import { COPY, TABLE_NAMES, stallDate } from '../content/copy';
import { DAILY_LINES, REACTIONS } from '../content/lines';
import { useHearts } from '../hooks/useHearts';
import { DAYS } from '../hooks/useMarket';
import type { Market } from '../hooks/useMarket';
import { withQuery } from '../logic/query';
import { PEEK } from '../hooks/wrap';
import { fingerprint } from '../logic/availability';
import { FAMILIAR_AT, MAX_TABLES, REACTION_MS, WELCOME_SHELLS } from '../logic/constants';
import { pickLine, pickReaction } from '../logic/lines';
import { splitStall, unionSeen } from '../logic/stall';
import type { KeeperId } from '../logic/types';

export function Stall({ m, welcomed }: { m: Market; welcomed: boolean }): ReactNode {
  const nav = useNav();
  const { query } = nav;
  const { ctx, tables, partner, ready, dayRead, askFresh } = m;
  const { today } = ctx;
  const pages = tables.length;
  const pill = useRef<HTMLSpanElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const hearts = useHearts(ctx.myWishes);
  const [{ quietCalls }] = useCoveSettings();
  const [peek] = useMySetting<string>(PEEK, '');

  // The tables this screen has shown me. One my partner asks for meanwhile waits behind a pill instead of moving things.
  const [known, setKnown] = useState<{ day: string; pages: number } | null>(null);
  const [passed, setPassed] = useState(0);
  if (dayRead && known?.day !== today) setKnown({ day: today, pages });
  const knownPages = known?.day === today ? known.pages : pages;
  const param = Number(query.get('table'));
  const page = Math.min(param >= 1 && param <= MAX_TABLES ? param : knownPages, pages) - 1;
  const announce = pages > knownPages && pages > passed;

  // the calendar turned over while the market was open
  const day = useRef(today);
  useEffect(() => {
    if (day.current === today) return;
    day.current = today;
    setPassed(0);
    nav.go('/', { replace: true });
    toast(COPY.newDay, { icon: '🌅', key: 'pet-market:day' });
  }, [today, nav]);

  // so that "coming round again" has a past to look at
  useEffect(() => {
    if (!dayRead) return;
    const seen = unionSeen(m.seen, tables);
    if (seen) db.merge(DAYS, today, { day: today, seen }).catch((e: unknown) => console.warn('[pet-market] the day was not noted', e));
  }, [dayRead, m.seen, tables, today]);

  // what the keepers say: the line of the day, the welcome, or a few seconds of excitement
  const [reaction, setReaction] = useState<{ keeper: KeeperId; text: string } | null>(null);
  const [welcome, setWelcome] = useState(false);
  const [pops, setPops] = useState(0);
  const [dealt, setDealt] = useState<number | null>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!reaction) return;
    const t = setTimeout(() => setReaction(null), REACTION_MS);
    return () => clearTimeout(t);
  }, [reaction]);
  useEffect(() => {
    if (!welcomed) return;
    setWelcome(true);
    floatText(`+${WELCOME_SHELLS}`, pill.current);
  }, [welcomed]);
  const lineOf = (keeper: KeeperId): string => {
    if (welcome && keeper === 'marigold') return COPY.stall.welcome;
    if (reaction?.keeper === keeper) return reaction.text;
    const pool = DAILY_LINES[keeper];
    return pool[pickLine(keeper, today, m.seed, pool.length)]?.text ?? '';
  };
  const tapKeeper = (keeper: KeeperId): void => {
    if (!quietCalls) playOtterCall('chuckle', { volume: 0.4 });
    haptics.tap();
    if (keeper === 'marigold') setWelcome(false);
    setReaction(null);
    setPops((n) => n + 1);
  };

  const show = (n: number, opts: { fresh: boolean }): void => {
    setKnown({ day: today, pages: Math.max(n, knownPages) });
    nav.go(withQuery('/', { table: String(n) }), { replace: true });
    if (!opts.fresh) { setDealt(null); return; }
    setDealt((d) => (d ?? 0) + 1);
    haptics.tap();
    Array.from({ length: 8 }, (_, i) => sfx.play('flip', { delay: 0.26 + i * 0.06, volume: 0.5 }));
    setReaction(pickReaction(REACTIONS, { when: 'fresh', day: today }));
    top.current?.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
  };
  const ask = (): void => {
    const next = Math.min(MAX_TABLES, pages + 1);
    askFresh().catch((e: unknown) => {
      console.warn('[pet-market] the fresh table was not laid', e);
      toast(COPY.stall.askFailed, { tone: 'warn' });
    });
    show(next, { fresh: true });
  };

  const slots = useMemo(() => tables[page] ?? [], [tables, page]);
  const sides = useMemo(() => splitStall(slots, CATALOG), [slots]);
  const wearing = useMemo(() => splitStall(tables[0] ?? [], CATALOG).quill.map((s) => s.itemId), [tables]);
  const familiar = (tables[0] ?? []).filter((s) => ctx.owns(s.itemId, 'either')).length >= FAMILIAR_AT;
  const theirs = fingerprint(ctx.partnerWishes);
  const news = theirs !== '' && theirs !== peek;
  const open = (itemId: ItemId, variant?: string): void => nav.go(withQuery(`/item/${itemId}`, { variant }));
  const grid: Omit<StallGridProps, 'slots'> = { ctx, partner, onOpen: open, onHeart: hearts.toggle };

  const side = (keeper: KeeperId, from: number): ReactNode => {
    const mine = sides[keeper];
    const other = sides[keeper === 'quill' ? 'marigold' : 'quill'];
    const text = mine.length ? lineOf(keeper) : other.length ? COPY.stall.out[keeper] : COPY.stall.bothOut;
    return (
      <Card className="relative flex flex-col gap-3 overflow-hidden" key={keeper}>
        <h2 className="sr-only">{COPY.stall.side[keeper]}</h2>
        <KeeperSays keeper={keeper} text={text} wearing={wearing} sayKey={`${text}#${pops}`} onTap={() => tapKeeper(keeper)} />
        {ready ? mine.length > 0 && <StallGrid key={`${today}#${page}#${dealt}`} {...grid} slots={mine} corner={keeper === 'quill' ? <PeekingOtter id={m.me.id} /> : <KelpPot />} {...(dealt !== null ? { dealt: { from, reduced } } : {})} /> : <Waiting />}
        {keeper === 'quill' && (!ready || mine.length % 2 === 0) && <span className="pointer-events-none -mt-1 -mb-4 flex h-14" aria-hidden="true"><PeekingOtter id={m.me.id} /></span>}
        {dealt !== null && !reduced && <span key={dealt} aria-hidden="true" className="tm-cloth pointer-events-none absolute inset-0 bg-tone-soft" />}
      </Card>
    );
  };

  return (
    <Screen title={COPY.title} subtitle={stallDate(today)} actions={<WalletPill ref={pill} />}
      {...(ctx.online ? {} : { headerExtra: <OfflineBanner /> })}>
      <div ref={top} className="flex scroll-mt-4 flex-col gap-4">
        <PocketStrip />
        {announce && (
          <div role="status" className="flex items-center gap-1 rounded-pill bg-tone-soft py-1 pr-1 pl-4 text-sm text-ink">
            <button type="button" className="flex min-h-11 flex-1 items-center gap-2 text-left font-bold" onClick={() => show(pages, { fresh: true })}>
              <Sparkles size={16} aria-hidden="true" className="shrink-0" />{COPY.stall.partnerFresh}
            </button>
            <IconButton label={COPY.stall.dismiss} icon={<X size={18} />} onClick={() => setPassed(pages)} />
          </div>
        )}
        {pages > 1 && (
          <Tabs<number> label={COPY.stall.tables} fit value={page + 1} onChange={(n) => show(n, { fresh: false })}
            tabs={tables.map((_, i) => ({ value: i + 1, label: TABLE_NAMES[i] ?? '' }))} />
        )}
        {side('quill', 0)}
        {side('marigold', sides.quill.length)}
        <FreshTable canAsk={m.canAsk} asked={m.asked} familiar={familiar && ready} waiting={!dayRead} onAsk={ask} />
        <Section title={COPY.stall.more}>
          <Card padded={false}>
            <ListRow leading={<ShoppingBasket size={22} aria-hidden="true" />} title={COPY.stall.staples} subtitle={COPY.stall.staplesSub} onClick={() => nav.go('/staples')} />
            <ListRow leading={<Heart size={22} aria-hidden="true" />} title={COPY.stall.wishes} subtitle={news ? COPY.stall.wishesNew : COPY.stall.wishesSub}
              trailing={<span className="flex items-center gap-2">{news && <span data-testid="wish-dot" aria-hidden="true" className="size-2.5 rounded-pill bg-accent" />}<ChevronRight size={18} aria-hidden="true" className="text-ink-3" /></span>}
              onClick={() => nav.go(news ? '/wishes?who=partner' : '/wishes')} />
          </Card>
        </Section>
        <p className="px-4 pb-2 text-center text-sm text-ink-3">{COPY.footer}</p>
      </div>
      {hearts.sheet}
    </Screen>
  );
}

/** Only the head shows: the rest of the drawing is below the edge of the panel. */
function PeekingOtter({ id }: { id: string }): ReactNode {
  return <span className="flex h-16 w-32 items-start justify-center overflow-hidden"><span className="-mt-4"><Otter memberId={id} pose="peek" face="curious" size={150} /></span></span>;
}

/** Marigold fills the free place of an odd table: a pot of kelp, exactly level. */
function KelpPot(): ReactNode {
  return (
    <svg viewBox="0 0 90 110" width={104} height={127} focusable="false" className="mb-2">
      <g fill="none" stroke="#5f8f3e" strokeWidth="6" strokeLinecap="round"><path d="M45 74C40 56 52 46 44 14" /><path d="M39 74C30 62 32 48 20 34" /><path d="M51 74c10-12 6-24 20-36" /></g>
      <g fill="#7fae4f" stroke="#3f5a2a" strokeWidth="1.8" strokeLinejoin="round">
        <path d="M44 16c-8-3-9-10-3-14 6 3 8 9 3 14ZM46 36c9 0 13-5 11-12-7 0-12 5-11 12ZM43 52c-8 1-13-3-12-10 7-1 12 3 12 10ZM21 36c-8 1-13-4-12-11 7 0 12 4 12 11ZM29 52c-7 4-13 1-15-5 6-3 12-1 15 5ZM70 40c-1-8 4-13 11-12 0 7-4 12-11 12ZM61 55c4-7 10-8 15-5-2 6-8 9-15 5Z" />
      </g>
      <path d="M22 72h46l-6 32c0 2-2 3-4 3H32c-2 0-4-1-4-3Z" fill="#ff9d2e" stroke="#7a3208" strokeWidth="2.2" strokeLinejoin="round" />
      <rect x="18" y="67" width="54" height="11" rx="5" fill="#ffb95c" stroke="#7a3208" strokeWidth="2.2" />
      <path d="M31 90c5-4 9 4 14 0s9 4 14 0" fill="none" stroke="#fff1d6" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

function Waiting(): ReactNode {
  return <div className="grid grid-cols-2 gap-3" data-testid="waiting">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} variant="card" height={168} />)}</div>;
}

function FreshTable({ canAsk, asked, familiar, waiting, onAsk }: { canAsk: boolean; asked: boolean; familiar: boolean; waiting: boolean; onAsk(): void }): ReactNode {
  if (!canAsk) return <p className="text-center text-sm text-ink-2">{asked ? COPY.stall.asked : COPY.stall.allOut}</p>;
  return (
    <div className="flex flex-col gap-1.5">
      <Button block variant={familiar ? 'primary' : 'secondary'} disabled={waiting} onClick={onAsk}>{COPY.stall.ask}</Button>
      <p className="text-center text-sm text-ink-3">{familiar ? COPY.stall.familiar : COPY.stall.askHelp}</p>
    </div>
  );
}
