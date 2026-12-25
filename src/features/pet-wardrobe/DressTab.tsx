// Dress: eight slots, the pieces for one of them, and nothing saved until "Wear this" (spec 3.2).
import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { Store } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { now } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { useNav } from '@/core/nav';
import { Badge, Button, EmptyState, Sheet, Skeleton, cx } from '@/core/ui';
import { WEARABLES } from '@/kits/pet-otter-kit';
import type { OtterProfile, WearSlot, WearableId } from '@/kits/pet-otter-kit';
import { ITEM_OF, ItemArt, RarityDot, nameOf } from './bridge';
import { EMPTY_SLOT, SLOT_LABEL } from './content';
import { effective, tryOn } from './draft';
import { matchesWorn } from './duo';
import { TAB_PATH, slotPath, useMarket } from './links';
import { SLOT_ORDER, countPieces, hiderOf, isNew } from './own';
import type { Piece, Pieces, Worn } from './own';
import { GiftGlyph, RingsGlyph, SlotGlyph } from './SlotGlyph';
import { pool, usePool } from './store';
import { BareTile, Mark, Tile } from './Tile';

function SlotRow({ slot, shown, onPick }: { slot: WearSlot; shown: Worn; onPick: (slot: WearSlot) => void }): ReactNode {
  const row = useRef<HTMLDivElement>(null);
  // Coming back to a slot further along, or arriving on one from a link, must not leave it out of sight.
  useEffect(() => {
    const box = row.current;
    const chip = box?.querySelector<HTMLElement>(`[data-slot="${slot}"]`);
    if (box && chip) box.scrollTo?.({ left: chip.offsetLeft - (box.clientWidth - chip.offsetWidth) / 2 });
  }, [slot]);
  const onKeyDown = (e: KeyboardEvent): void => {
    const at = SLOT_ORDER.indexOf(slot);
    const to = e.key === 'ArrowRight' ? at + 1 : e.key === 'ArrowLeft' ? at - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? SLOT_ORDER.length - 1 : null;
    if (to === null) return;
    e.preventDefault();
    const next = SLOT_ORDER[(to + SLOT_ORDER.length) % SLOT_ORDER.length];
    if (!next) return;
    onPick(next);
    row.current?.querySelector<HTMLElement>(`[data-slot="${next}"]`)?.focus();
  };
  return (
    <div ref={row} role="tablist" aria-label="What to change" className="wd-slots" onKeyDown={onKeyDown}>
      {SLOT_ORDER.map((s) => {
        const on = s === slot;
        const filled = Boolean(shown[s]);
        return (
          <button key={s} type="button" role="tab" data-slot={s} aria-selected={on} aria-controls="wd-pieces" tabIndex={on ? 0 : -1}
            aria-label={`${SLOT_LABEL[s]}, ${filled ? nameOf(shown[s] ?? '') : 'bare'}`}
            className={cx('flex min-h-14 min-w-14 flex-none flex-col items-center justify-center gap-0.5 rounded-control border-2 px-2 py-1 text-xs font-bold',
              on ? 'border-primary bg-primary-soft text-primary' : 'border-transparent bg-surface text-ink-2')}
            onClick={() => onPick(s)}>
            <SlotGlyph slot={s} />
            <span className="flex items-center gap-1">
              {SLOT_LABEL[s]}
              <span aria-hidden="true" className={cx('inline-block h-2 w-2 rounded-pill border-2 border-current', filled && 'bg-current')} />
            </span>
          </button>
        );
      })}
    </div>
  );
}

function PieceSheet({ piece, partner, onClose }: { piece: Piece | null; partner: Member | null; onClose: () => void }): ReactNode {
  const def = piece ? ITEM_OF[piece.wearableId] : undefined;
  return (
    <Sheet open={piece !== null} onClose={onClose} title={piece?.name ?? ''}>
      {piece && def && (
        <div className="grid justify-items-center gap-3 pb-2 text-center">
          <ItemArt itemId={piece.itemId} size={168} animate decorative />
          <p className="text-ink">{def.blurb}</p>
          <RarityDot rarity={def.rarity} label />
          {piece.shared && <p className="text-sm text-ink-2">Belongs to you both. You can wear it at the same time.</p>}
          {piece.giftedBy && (
            <figure className="m-0 grid gap-1 rounded-card bg-together-soft px-4 py-3">
              <figcaption className="inline-flex items-center justify-center gap-2 font-bold text-together"><GiftGlyph />From {partner?.id === piece.giftedBy ? partner.name : 'you'}</figcaption>
              {piece.note && <blockquote className="m-0 text-ink [overflow-wrap:anywhere]">{piece.note}</blockquote>}
            </figure>
          )}
        </div>
      )}
    </Sheet>
  );
}

export function DressTab({ profile, pieces, ready, slot, partner, partnerOtter }: {
  profile: OtterProfile; pieces: Pieces; ready: boolean; slot: WearSlot; partner: Member | null; partnerOtter: OtterProfile | undefined;
}): ReactNode {
  const nav = useNav();
  const market = useMarket();
  const { dress } = usePool();
  const [info, setInfo] = useState<Piece | null>(null);
  const saved = profile.look.worn;
  const shown = effective(saved, dress);
  const list = pieces[slot];

  const pick = (s: WearSlot): void => {
    if (s === slot) return;
    sfx.play('tap');
    pool.set({ slot: s });
    nav.go(slotPath(s), { replace: true });
  };
  const put = (id: WearableId | null): void => {
    const next = tryOn(saved, dress, slot, id);
    const on = effective(saved, next)[slot];
    if (on === shown[slot]) return;
    pool.set({ dress: next });
    if (on) {
      sfx.play('place', { volume: 0.5 });
      haptics.light();
    } else sfx.play('pop');
    const back = (on ?? null) === (saved[slot] ?? null);
    if (back) pool.say(on ? `${nameOf(on)}, as saved.` : `${SLOT_LABEL[slot]} is bare, as saved.`);
    else pool.say(on ? `Trying the ${nameOf(on)}. Not saved yet.` : `${SLOT_LABEL[slot]} is bare. Not saved yet.`);
  };

  if (!ready) return <div className="wd-pieces" aria-busy="true">{[0, 1, 2].map((i) => <Skeleton key={i} height={128} />)}</div>;
  const wornStray = [...new Set([saved[slot], shown[slot]])].filter((id): id is WearableId => Boolean(id) && !list.some((p) => p.wearableId === id));
  if (countPieces(pieces) === 0 && Object.keys(shown).length === 0 && Object.keys(saved).length === 0) {
    return (
      <EmptyState icon="🧣" title="Just fur, and it suits you"
        body="Things to wear turn up at the Tideline Market and come home from voyages. Coat and whiskers are yours to change any time."
        action={(
          <div className="flex flex-wrap justify-center gap-2">
            <Button onClick={() => nav.go(TAB_PATH.coat, { replace: true })}>Change coat</Button>
            {market && <Button variant="ghost" icon={Store} onClick={market}>See today's stall</Button>}
          </div>
        )} />
    );
  }

  const hider = hiderOf(shown, slot, WEARABLES);
  const stateOf = (id: WearableId | null): string | null => {
    if ((shown[slot] ?? null) !== id) return null;
    return (saved[slot] ?? null) === id ? 'Wearing' : 'Trying';
  };
  const label = (name: string, state: string | null, extras: (string | false)[] = []): string =>
    [name, SLOT_LABEL[slot].toLowerCase(), state?.toLowerCase(), ...extras].filter(Boolean).join(', ');
  const time = now();
  return (
    <div className="grid gap-3">
      <SlotRow slot={slot} shown={shown} onPick={pick} />
      {hider && <p className="m-0 rounded-control bg-surface-2 px-3 py-2 text-sm text-ink-2">Tucked under the {nameOf(hider)}. It will be back when that comes off.</p>}
      <div id="wd-pieces" role="tabpanel" aria-label={SLOT_LABEL[slot]} className="wd-pieces">
        <BareTile label={label('Nothing', shown[slot] ? null : saved[slot] ? 'trying' : 'wearing')} pressed={!shown[slot]}
          state={shown[slot] ? null : saved[slot] ? 'Trying' : 'Wearing'} onPress={() => put(null)} />
        {wornStray.map((id) => (
          <Tile key={id} itemId={ITEM_OF[id]?.id ?? id} label={label(nameOf(id), stateOf(id))} pressed={shown[slot] === id} state={stateOf(id)} onPress={() => put(id)} />
        ))}
        {list.map((p) => {
          const state = stateOf(p.wearableId);
          const fresh = isNew(p, time);
          const match = partnerOtter ? matchesWorn(p.wearableId, partnerOtter.look.worn, ITEM_OF) : false;
          const gift = Boolean(p.giftedBy);
          return (
            <Tile key={p.wearableId} itemId={p.itemId} pressed={shown[slot] === p.wearableId} state={state}
              label={label(p.name, state, [fresh && 'new', gift && `a gift from ${partner?.id === p.giftedBy ? partner?.name : 'you'}`, match && `matches what ${partnerOtter?.name} is wearing`])}
              badge={(fresh || gift || match) && <>{fresh && <Badge tone="shell">New</Badge>}{gift && <Mark><GiftGlyph /></Mark>}{match && <Mark><RingsGlyph /></Mark>}</>}
              onPress={() => put(p.wearableId)} onInfo={() => setInfo(p)} infoLabel={`About ${p.name}`} />
          );
        })}
      </div>
      {list.length === 0 && wornStray.length === 0 && (
        <div className="grid justify-items-start gap-2">
          <p className="m-0 text-ink-2">{EMPTY_SLOT[slot]}</p>
          {market && <Button variant="ghost" icon={Store} onClick={market}>See today's stall</Button>}
        </div>
      )}
      <PieceSheet piece={info} partner={partner} onClose={() => setInfo(null)} />
    </div>
  );
}
