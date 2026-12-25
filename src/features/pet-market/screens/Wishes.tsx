// Three hearts each (spec 3.4). What I wrapped from my partner's list is marked for me alone.
import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import type { Member } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { Button, Card, EmptyState, IconButton, PartnerGate, Screen, Section, Skeleton, TabPanel, Tabs } from '@/core/ui';
import { Otter } from '@/kits/pet-otter-kit';
import { GiftSheet, PriceTag, getItem, itemName, useStash } from '@/kits/pet-goods-kit';
import type { ItemId } from '@/kits/pet-goods-kit';
import { ArtTile, WalletPill } from '../components/bits';
import { COPY, shortDate } from '../content/copy';
import { useHearts } from '../hooks/useHearts';
import { MARKET_CTX } from '../hooks/useMarket';
import type { Market } from '../hooks/useMarket';
import { useQuery } from '../hooks/useQuery';
import { PEEK, WRAPPED } from '../hooks/wrap';
import { fingerprint } from '../logic/availability';
import { MAX_WISHES } from '../logic/constants';
import { partnerRows } from '../logic/gift';
import type { WrappedMarks } from '../logic/types';

type Who = 'me' | 'partner';

export function Wishes({ m }: { m: Market }): ReactNode {
  const nav = useNav();
  const who: Who = useQuery().get('who') === 'partner' ? 'partner' : 'me';
  const { partner, ready } = m;
  return (
    <Screen title={COPY.wishes.title} actions={<WalletPill />} headerExtra={(
      <Tabs<Who> label={COPY.wishes.tabs} fit idPrefix="market-wishes" value={who} onChange={(w) => nav.go(`/wishes?who=${w}`, { replace: true })}
        tabs={[{ value: 'me', label: COPY.wishes.mine }, { value: 'partner', label: partner ? COPY.wishes.theirs(partner.name) : COPY.wishes.partnerTab }]} />
    )}>
      <TabPanel idPrefix="market-wishes" value={who}>
        {!ready ? <div className="flex flex-col gap-3"><Skeleton variant="card" height={88} /><Skeleton variant="card" height={88} /></div>
          : who === 'me' ? <Mine m={m} />
            : partner ? <Theirs m={m} partner={partner} /> : <PartnerGate title={COPY.wishes.gate} />}
      </TabPanel>
    </Screen>
  );
}

function Row({ itemId, variant, sub, children }: { itemId: ItemId; variant?: string; sub?: ReactNode; children?: ReactNode }): ReactNode {
  const nav = useNav();
  const def = getItem(itemId);
  if (!def) return null;
  const name = itemName(itemId, variant);
  return (
    <Card className="flex items-center gap-3" data-testid={`wish-${itemId}`}>
      <button type="button" aria-label={COPY.wishes.look(name)} onClick={() => nav.go(`/item/${itemId}`)} className="rounded-control transition-transform ease-squish active:scale-95 focus-visible:outline-3 focus-visible:outline-tone">
        <ArtTile itemId={itemId} {...(variant ? { variant } : {})} />
      </button>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="leading-tight font-bold text-ink [overflow-wrap:anywhere]">{name}</span>
        {sub ?? (def.price && <PriceTag price={def.price} />)}
      </div>
      <div className="flex shrink-0 items-center gap-1">{children}</div>
    </Card>
  );
}

function Mine({ m }: { m: Market }): ReactNode {
  const nav = useNav();
  const { myWishes } = m.ctx;
  const hearts = useHearts(myWishes);
  const free = Math.max(0, MAX_WISHES - myWishes.length);
  return (
    <div className="flex flex-col gap-3">
      {myWishes.map((id) => (
        <div key={id} className="tm-flip">
          <Row itemId={id}>
            <Button size="sm" variant="ghost" onClick={() => nav.go(`/item/${id}`)}>{COPY.wishes.getIt}</Button>
            <IconButton label={COPY.wishes.remove(itemName(id))} icon={<X size={20} />} onClick={() => hearts.toggle(id)} />
          </Row>
        </div>
      ))}
      {Array.from({ length: free }, (_, i) => (
        <div key={i} className="flex min-h-[88px] items-center gap-4 rounded-card border-2 border-dashed border-line-strong px-4 text-sm text-ink-3">
          <svg viewBox="0 0 24 24" width={36} height={36} aria-hidden="true" className="shrink-0" fill="none" stroke="currentColor" strokeWidth="1.4" strokeDasharray="2.4 2" strokeLinejoin="round">
            <path d="M12 21.400 8.900 20.200C3.400 17.600 1.200 9.900 4.600 6 6.200 3.100 9.400 2.400 12 2.400s5.800.7 7.400 3.600c3.400 3.900 1.200 11.600-4.300 14.200Z" />
          </svg>
          {myWishes.length === 0 && i === 0 ? COPY.wishes.hint : COPY.wishes.free}
        </div>
      ))}
      <p className="px-2 text-sm text-ink-3">{m.partner ? COPY.wishes.helper(m.partner.name) : COPY.wishes.helperAlone}</p>
      {hearts.sheet}
    </div>
  );
}

function Theirs({ m, partner }: { m: Market; partner: Member }): ReactNode {
  const nav = useNav();
  const { ctx } = m;
  const stash = useStash();
  const [marks] = useMySetting<WrappedMarks>(WRAPPED, {});
  const [peek, setPeek] = useMySetting<string>(PEEK, '');
  const [wrapping, setWrapping] = useState<string | null>(null);
  const print = fingerprint(ctx.partnerWishes);
  useEffect(() => {
    if (print !== peek) setPeek(print).catch((e: unknown) => console.warn('[pet-market] the peek was not noted', e));
  }, [print, peek, setPeek]);
  const rows = partnerRows(ctx.partnerWishes, marks, ctx.today).filter((r) => getItem(r.itemId));
  return (
    <div className="flex flex-col gap-3">
      {rows.length === 0 && (
        <EmptyState icon={<Otter memberId={partner.id} pose="float" size={110} />} title={COPY.wishes.emptyTitle(partner.name)} body={COPY.wishes.emptyBody}
          action={<Button onClick={() => nav.go('/')}>{COPY.wishes.browse}</Button>} />
      )}
      {rows.map((r) => (r.wrappedOn
        ? <Row key={r.itemId} itemId={r.itemId} sub={<span className="text-sm text-ink-2">{COPY.wishes.wrappedOn(shortDate(r.wrappedOn))}</span>} />
        : (
          <Row key={r.itemId} itemId={r.itemId}>
            <Button size="sm" variant="accent" aria-label={COPY.wishes.wrapFor(itemName(r.itemId))} onClick={() => nav.go(`/gift/${r.itemId}`)}>{COPY.wishes.wrapIt}</Button>
          </Row>
        )))}
      {stash.length > 0 && (
        <Section title={COPY.wishes.stash}>
          <div className="flex flex-col gap-3">
            {stash.map((o) => (
              <Row key={o.id} itemId={o.itemId} {...(o.variant ? { variant: o.variant } : {})}>
                <Button size="sm" variant="accent" aria-label={COPY.wishes.wrapFor(itemName(o.itemId, o.variant))} onClick={() => setWrapping(o.id)}>{COPY.wishes.wrapIt}</Button>
              </Row>
            ))}
          </div>
        </Section>
      )}
      {rows.length > 0 && <p className="px-2 text-sm text-ink-3">{COPY.wishes.secret}</p>}
      <GiftSheet open={wrapping !== null} onClose={() => setWrapping(null)} ctx={MARKET_CTX} {...(wrapping ? { preset: [wrapping] } : {})} />
    </div>
  );
}
