// Things left for me (spec 3.5): the tray on the Float, and the sheet where a parcel comes undone.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { floatText, haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { OfflineError } from '@/core/sdk';
import { notify } from '@/core/services';
import { Button, EmptyState, Section, Sheet, Skeleton, Stack, cx, toast } from '@/core/ui';
import { DEFAULT_WRAP, ItemArt, ItemCard, itemName, openGift, useGoodsReady, usePocket } from '@/kits/pet-goods-kit';
import type { ItemMeta } from '@/kits/pet-goods-kit';
import { OtterAvatar } from '@/kits/pet-otter-kit';
import { welcomeWaiting } from './first/firstRun';
import { openWelcome } from './paddle';
import { useCove } from './state';
import { S, withArticle } from './strings';
import './scene/cove-scene.css';

export interface Waiting { id: string; wrap: string; label: string }

/** What is waiting for me: the welcome parcel first, then whatever the kit has in my pocket (three at most). */
export function useWaiting(): Waiting[] {
  const { me, cove, partnerName } = useCove();
  const gifts = usePocket();
  const list = gifts.map((g) => ({ id: g.id, wrap: g.wrap || DEFAULT_WRAP, label: S.fromSender(partnerName) }));
  return welcomeWaiting(cove, me.id) ? [{ id: 'welcome', wrap: DEFAULT_WRAP, label: S.welcomeTitle }, ...list] : list;
}

export function Tray({ waiting }: { waiting: Waiting[] }): ReactNode {
  const nav = useNav();
  const reduced = useReducedMotion();
  if (waiting.length === 0) return null;
  return (
    <Section title={S.leftForYou}>
      <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
        {waiting.map((w, i) => (
          <li key={w.id} className="flex">
            <button type="button" aria-label={S.parcelLabel(w.label)} onClick={() => { haptics.tap(); nav.go(`/pocket/${encodeURIComponent(w.id)}`); }}
              className="flex w-24 flex-col items-center gap-1 rounded-card bg-surface p-2 shadow-card transition-transform ease-squish active:scale-95 focus-visible:outline-3 focus-visible:outline-tone">
              <span className={cx('inline-flex', !reduced && 'pc-parcel')} style={{ animationDelay: `${-0.9 * i}s` }}><ItemArt itemId={w.wrap} size={60} decorative /></span>
              <span className="text-center text-xs leading-tight text-ink-2 [overflow-wrap:anywhere]">{w.label}</span>
            </button>
          </li>
        ))}
      </ul>
    </Section>
  );
}

interface Opened { items: { key: string; itemId: string; variant?: string; meta?: ItemMeta }[]; note?: string; from: string }

export function PocketSheet({ giftId, open, onClose }: { giftId: string; open: boolean; onClose(): void }): ReactNode {
  const gifts = usePocket();
  const loaded = useGoodsReady();
  // After a reload the pocket needs a moment to fill: only then may the sheet say that nothing is there. Once a
  // parcel is on screen it stays, because opening it takes it out of the pocket.
  const known = useRef('');
  if (giftId && (giftId === 'welcome' || loaded || gifts.some((g) => g.id === giftId))) known.current = giftId;
  return (
    <Sheet open={open} onClose={onClose} size="full" tone="cove" label={S.leftForYou}>
      {giftId && (known.current === giftId
        ? <Parcel key={giftId} giftId={giftId} onClose={onClose} />
        : <div aria-hidden="true"><Skeleton height={280} /></div>)}
    </Sheet>
  );
}

function Parcel({ giftId, onClose }: { giftId: string; onClose(): void }): ReactNode {
  const { me, partner, space, myName, partnerName, cove, call } = useCove();
  const gifts = usePocket();
  const reduced = useReducedMotion();
  const mineAlready = giftId === 'welcome' && cove?.welcome?.claimedBy === me.id ? cove.welcome : null;
  // Kept as it was when the sheet opened: an opened gift leaves the pocket at once.
  const [gift] = useState(() => gifts.find((g) => g.id === giftId));
  const [opened, setOpened] = useState<Opened | null>(() => (mineAlready
    ? { items: [{ key: 'welcome', itemId: mineAlready.itemId }], note: mineAlready.note, from: mineAlready.from }
    : null));
  const canOpen = gift !== undefined || (giftId === 'welcome' && welcomeWaiting(cove, me.id));
  const [stage, setStage] = useState<'tied' | 'loosening' | 'gone'>(() => (canOpen ? 'loosening' : 'gone'));
  const [thanked, setThanked] = useState(false);
  const shelf = useRef<HTMLDivElement>(null);
  const busy = useRef(false);

  const reveal = useCallback(async (): Promise<void> => {
    if (busy.current) return;
    busy.current = true;
    try {
      if (giftId === 'welcome') {
        const w = await openWelcome(me.id, space.id);
        if (!w) { setStage('gone'); return; }
        setOpened({ items: [{ key: 'welcome', itemId: w.itemId }], note: w.note, from: w.from });
      } else {
        const got = await openGift(giftId);
        setOpened({ items: got.map((o) => ({ key: o.id, itemId: o.itemId, variant: o.variant, meta: o.meta })), note: gift?.note, from: gift?.from ?? '' });
      }
      sfx.play('success');
      haptics.success();
    } catch (error) {
      if (!(error instanceof OfflineError)) console.warn('[pet-cove] a parcel stayed shut', error);
      toast(error instanceof OfflineError ? S.giftOffline : S.kitError);
      setStage('tied');
    } finally {
      busy.current = false;
    }
  }, [gift, giftId, me.id, space.id]);

  useEffect(() => {
    if (stage !== 'loosening' || opened) return;
    sfx.play('flip');
    const t = setTimeout(() => void reveal(), reduced ? 60 : 600);
    return () => clearTimeout(t);
  }, [stage, opened, reveal, reduced]);

  const first = opened?.items[0];
  const firstName = first ? itemName(first.itemId, first.variant, first.meta) : '';
  useEffect(() => { if (firstName && shelf.current) floatText(firstName, shelf.current); }, [firstName]);

  if (!opened) {
    if (stage === 'gone') return <EmptyState icon="🌿" title={S.giftGone} action={<Button onClick={onClose}>{S.lovely}</Button>} />;
    return (
      <div className="flex min-h-[50dvh] flex-col items-center justify-center gap-5 text-center">
        <button type="button" disabled={stage === 'loosening'} aria-label={S.untieHint} onClick={() => setStage('loosening')}
          className="rounded-card p-3 focus-visible:outline-3 focus-visible:outline-tone">
          <span className={cx('inline-flex', !reduced && (stage === 'loosening' ? 'pc-untie' : 'pc-parcel'))}><ItemArt itemId={gift?.wrap || DEFAULT_WRAP} size={168} decorative /></span>
        </button>
        <p role="status" className="m-0 text-ink-2">{stage === 'loosening' ? S.untying : S.untieHint}</p>
      </div>
    );
  }

  const fromPartner = partner !== null && opened.from === partner.id;
  const thank = (): void => {
    setThanked(true);
    call('chirp');
    haptics.light();
    notify.partner({ feature: 'pet-cove', kind: 'info', title: S.thanksTitle(myName), body: S.thanksBody(withArticle(firstName)), key: `pet-cove:thanks:${giftId}` })
      .then(() => toast(S.chirpSent, { tone: 'good' }), (error: unknown) => {
        console.warn('[pet-cove] the thank-you did not go through', error);
        setThanked(false);
        toast(S.kitError);
      });
  };
  return (
    <Stack gap={5} className="pb-2" data-opened={giftId}>
      <h2 className="m-0 text-center text-2xl">{fromPartner ? S.fromSender(partnerName) : S.fromNeighbours}</h2>
      <div ref={shelf} className={cx('mx-auto grid w-full gap-3', opened.items.length > 1 ? 'grid-cols-2' : 'max-w-52 grid-cols-1')}>
        {opened.items.map((o, i) => (
          <div key={o.key} className={reduced ? 'pc-fade' : 'pc-lift'} style={{ animationDelay: `${i * 120}ms` }}>
            <ItemCard itemId={o.itemId} owned {...(o.variant ? { variant: o.variant } : {})} {...(o.meta ? { meta: o.meta } : {})} />
          </div>
        ))}
      </div>
      {opened.note && <SpeechNote from={fromPartner ? opened.from : null} text={opened.note} />}
      <Stack gap={2}>
        <Button block size="lg" onClick={onClose}>{S.lovely}</Button>
        {fromPartner && <Button block variant="secondary" icon="🎶" disabled={thanked} onClick={thank}>{thanked ? S.chirpSent : S.happyChirp}</Button>}
      </Stack>
    </Stack>
  );
}

function SpeechNote({ from, text }: { from: string | null; text: string }): ReactNode {
  return (
    <figure className="m-0 flex items-end gap-3">
      {from ? <OtterAvatar memberId={from} size={56} /> : <span className="text-4xl" aria-hidden="true">🐚</span>}
      <blockquote className="relative m-0 min-w-0 flex-1 rounded-card rounded-bl-sm bg-surface-2 p-4 font-display text-lg leading-snug whitespace-pre-wrap text-ink [overflow-wrap:anywhere]">{text}</blockquote>
    </figure>
  );
}
