// Opening what waits in the tray, one parcel after another. Things count as opened the moment the string comes off.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Dialog } from '@/core/ui';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import type { ItemInstance } from '@/kits/rpg-engine';
import { MaterialIcon } from '@/kits/rpg-art';
import { ItemCard, RARITY_LABEL, SLOT_LABEL, STAT_LABEL, useRpgUiPrefs } from '@/kits/rpg-ui';
import { firstTry, useChanges } from '../actions';
import { COPY, FOUND_TAGS, pick, say } from '../copy';
import { useGear, useHold } from '../gear-context';
import type { Gear } from '../gear-context';
import { viewItem, viewMaterial } from '../logic/adapt';
import type { ItemView } from '../logic/adapt';
import { ownerLine } from '../logic/bag';
import type { Entry } from '../logic/bag';
import { PaperScrap, PeekingGiver } from './bits';
import { flyIcon, slotTarget } from './fly';
import { ParcelArt, paperOf } from './Parcel';
import { Unwrap } from './Unwrap';
import { wearIt } from './useWear';

export function lookOf(id: string, g: Gear) {
  return [g.mine, g.theirs].find((b) => b?.hero.memberId === id)?.hero.look;
}
/** ItemCard prints a note as a quote; here it has its own scrap of paper. */
export function withoutNote({ note: _note, ...item }: ItemInstance): ItemInstance { return item; }

export function announcement(v: ItemView, g: Gear): string {
  const name = v.item.plus ? say(COPY.namePlus, { name: v.name, n: v.item.plus }) : v.name;
  const parts = [say(COPY.announce, {
    name, rarity: RARITY_LABEL[v.item.rarity], slot: v.slot ? SLOT_LABEL[v.slot] : '', stat: STAT_LABEL[v.item.stat.id].toLowerCase(), n: v.stat,
  })];
  if (v.item.giftedBy && v.item.giftedBy !== g.me) {
    parts.push(say(COPY.announceGift, { giver: g.name(v.item.giftedBy) }));
    if (v.item.note) parts.push(`${COPY.announceNote} ${v.item.note}`);
  }
  return parts.join(' ');
}

/** The open item with its choices. Also the last page of a craft. */
export function Unwrapped({ view, worn, note, spoken, peek }: { view: ItemView; worn?: ItemView; note?: boolean; spoken: string; peek?: string }) {
  const g = useGear();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  const { item } = view;
  return (
    <div className="gear-a-in flex flex-col gap-3" data-testid="unwrapped">
      <h3 ref={heading} tabIndex={-1} className="oh-sr">{view.name}</h3>
      <p role="status" className="oh-sr">{spoken}</p>
      {note && item.note && item.giftedBy && <PaperScrap giver={g.name(item.giftedBy)} unfold>{item.note}</PaperScrap>}
      <div className="relative" data-fly-from="">
        {peek && <PeekingGiver id={peek} />}
        <ItemCard
          item={withoutNote(item)} base={view.base} compact={!view.known} ownerLine={ownerLine(item, g.name)}
          {...(view.trait ? { trait: view.trait } : {})}
          {...(worn ? { compareTo: worn.item, compareBase: worn.base, ...(worn.trait ? { compareTrait: worn.trait } : {}) } : {})}
        />
      </div>
      {/* side by side the card has room for the trait's name only */}
      {worn && view.trait && <p className="px-1 text-sm leading-snug"><strong>{view.trait.name}.</strong> {view.trait.desc}</p>}
      {!worn && view.known && <p className="px-1 text-sm font-semibold text-ink-2">{COPY.nothingWorn}</p>}
    </div>
  );
}

export function UnwrapDialog({ first, onClose }: { first: Entry | null; onClose(): void }) {
  const g = useGear();
  const { quickReveals } = useRpgUiPrefs();
  const reduced = useReducedMotion();
  const { busy, run } = useChanges();
  const [entry, setEntry] = useState<Entry | null>(null);
  const [open, setOpen] = useState(false);
  const [wornNow, setWornNow] = useState<ItemView>();
  const [wearing, setWearing] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const [was, setWas] = useState<Entry | null>(null);
  if (first !== was) {
    setWas(first);
    if (first) { setEntry(first); setOpen(false); setWearing(false); setWornNow(undefined); }
  }
  useHold(first !== null);

  const item = entry && entry.k !== 'bundle' ? entry.item : undefined;
  const view = item && viewItem(item, g.c);
  const rest = g.tray.filter((e) => e.key !== entry?.key);
  const next = (): void => { setEntry(rest[0] ?? null); setOpen(false); setWearing(false); setWornNow(undefined); if (!rest.length) onClose(); };
  const { markSeen } = g;
  const begin = useCallback((): void => {
    if (!item) return;
    // what it would replace, as it was: wearing it must not make the comparison compare it with itself
    const now = view?.slot ? g.mine.worn[view.slot] : undefined;
    setWornNow(now && viewItem(now, g.c));
    markSeen([item.uid]);
    firstTry();
  }, [item, view, g, markSeen]);

  const wear = async (): Promise<void> => {
    if (!view?.slot || !(await wearIt(view, run))) return;
    flyIcon(panel.current?.querySelector('[data-fly-from]') ?? null, slotTarget(view.slot));
    if (rest.length) setWearing(true);
    else onClose();
  };

  if (!entry) return null;
  if (entry.k === 'bundle') {
    const { delivery: d } = entry;
    const material = viewMaterial(d.materialId, g.c);
    const line = say(COPY.bundleLine, { giver: g.heroName(d.from), n: d.n, material: material.said });
    const take = (): void => { g.dropBundle(d.id); sfx.play('coin'); haptics.light(); next(); };
    return (
      <Dialog open={first !== null} onClose={onClose} title={COPY.bundleTitle} tone="adventure" actions={<Button block onClick={take}>{COPY.lovely}</Button>}>
        <div className="flex flex-col items-center gap-3 pb-1 text-center">
          <span className="relative inline-block">
            <ParcelArt paper={{ look: 'bundle' }} size={120} />
            <span className="absolute -right-2 bottom-1 rounded-pill bg-surface p-1.5 shadow-card"><MaterialIcon id={material.id} size={36} /></span>
          </span>
          <p className="font-display text-xl leading-snug">{line}</p>
          {material.desc && <p className="text-sm text-ink-2">{material.desc}</p>}
        </div>
      </Dialog>
    );
  }

  const giver = entry.k === 'gift' ? entry.item.giftedBy! : entry.item.foundBy;
  const name = g.heroName(giver);
  const tag = entry.k === 'gift' ? say(entry.item.note ? COPY.giftWithNote : COPY.giftPlain, { giver: name }) : say(pick(FOUND_TAGS, entry.item.uid), { finder: name });
  const more = rest.length;
  const onward = more
    ? <Button variant={wearing ? 'primary' : 'secondary'} disabled={busy !== null} onClick={next}>{say(COPY.nextParcel, { n: more })}</Button>
    : <Button variant="secondary" disabled={busy !== null} onClick={onClose}>{COPY.intoBag}</Button>;
  return (
    <Dialog
      open={first !== null} onClose={onClose} title={entry.k === 'gift' ? COPY.giftTitle : COPY.parcelTitle} tone="adventure" dismissible={busy === null}
      actions={open && view && (
        <>
          {onward}
          {view.known && !wearing && <Button loading={busy === 'wear'} disabled={!g.online} onClick={() => void wear()}>{COPY.wearIt}</Button>}
        </>
      )}
    >
      <div ref={panel}>
        {!open && view && (
          <Unwrap
            key={entry.key} view={view} paper={paperOf(entry.k, lookOf(giver, g))} tag={tag} action={COPY.tug} auto={quickReveals}
            onStart={begin} onOpened={() => setOpen(true)}
          />
        )}
        {open && view && (
          <Unwrapped
            view={view} worn={wornNow} note={entry.k === 'gift'} spoken={announcement(view, g)}
            {...(entry.k === 'gift' && !reduced && !quickReveals ? { peek: giver } : {})}
          />
        )}
        {open && wearing && <p role="status" className="mt-2 px-1 text-sm font-bold text-good">{COPY.wearing}</p>}
      </div>
    </Dialog>
  );
}
