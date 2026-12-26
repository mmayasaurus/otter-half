import { useState } from 'react';
import type { ReactNode } from 'react';
import { Gift, Hammer, Pin, Scissors } from 'lucide-react';
import { useNav } from '@/core/nav';
import { haptics, sfx } from '@/core/fx';
import { Button, Card, EmptyState } from '@/core/ui';
import type { ItemInstance } from '@/kits/rpg-engine';
import { HeroFigure, ItemIcon } from '@/kits/rpg-art';
import { CALLING_LABEL, ItemCard } from '@/kits/rpg-ui';
import { useChanges } from '../actions';
import { COPY, say } from '../copy';
import { useGear } from '../gear-context';
import { mendStep, SLOTS, twinOfItem, viewItem } from '../logic/adapt';
import type { ItemView, TwinView } from '../logic/adapt';
import { canBreak, ownerLine, sameHaul } from '../logic/bag';
import type { Entry } from '../logic/bag';
import { wearing } from '../logic/compare';
import { DiffLines, Heading, PaperScrap } from '../parts/bits';
import { useBreakDown } from '../parts/BreakDown';
import { Frame } from '../parts/Frame';
import { GiftSheet } from '../parts/GiftSheet';
import { MendSheet } from '../parts/MendSheet';
import { UnwrapDialog, withoutNote } from '../parts/UnwrapDialog';
import { takeOff, useBattleOpen, wearIt } from '../parts/useWear';
import { useGearArt } from '../parts/WornPanel';

/** What would change: the kit's two columns, the real numbers, and the figure trying it on. */
function Compare({ v }: { v: ItemView }) {
  const g = useGear();
  const slot = v.slot ?? 'memento';
  const now = g.mine.worn[slot];
  const art = useGearArt(wearing(g.mine.worn, slot, v.item));
  const worn = now && viewItem(now, g.c);
  return (
    <section className="flex flex-col gap-2.5" data-testid="compare">
      <Heading>{worn ? COPY.whatChanges : COPY.nothingWorn}</Heading>
      {worn && (
        <ItemCard
          item={withoutNote(v.item)} base={v.base} compareTo={withoutNote(worn.item)} compareBase={worn.base}
          {...(v.trait ? { trait: v.trait } : {})} {...(worn.trait ? { compareTrait: worn.trait } : {})}
        />
      )}
      <Card variant="flat" className="flex items-center gap-3">
        <HeroFigure look={g.mine.hero.look} gearArt={art} size={112} title={say(COPY.tryingOn, { item: v.name })} />
        <div className="min-w-0 flex-1"><DiffLines lines={g.diff('mine', slot, v.item)} /></div>
      </Card>
    </section>
  );
}

function TwinBlock({ twin, v, mine }: { twin: TwinView; v: ItemView; mine: boolean }) {
  const g = useGear();
  const awake = g.statsOf(g.me)?.twins.includes(twin.id) && (mine ? g.mine : g.theirs)?.wornSet.has(v.item.uid);
  const values = { item: twin.otherName, partner: g.partnerName };
  const half = (list: ItemInstance[] | undefined): ItemInstance[] => (list ?? []).filter((i) => i.baseId === twin.otherId);
  // seen from the bag the item is in
  const [own, across] = mine ? [g.mine, g.theirs] : [g.theirs, g.mine];
  const there = half(across?.items);
  const where = there.some((i) => across?.wornSet.has(i.uid)) ? (mine ? COPY.twinWornByPartner : COPY.twinWornByMe)
    : there.length ? (mine ? COPY.twinInPartnerBag : COPY.twinInMyBag)
      : half(own?.items).length ? COPY.twinAlsoMine : COPY.twinOut;
  return (
    <Card variant="flat" className="flex flex-col gap-2.5" data-testid="twin">
      <div className="flex items-center gap-3">
        <span className="flex-none"><ItemIcon baseId={twin.otherId} art={twin.otherArt} rarity={1} twin size={48} /></span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg leading-tight font-semibold">{say(COPY.twinTitle, { twin: twin.name })}</h2>
          <p className="mt-0.5 text-sm leading-snug text-ink-2">{say(where, values)}</p>
        </div>
      </div>
      <p className="leading-snug">{twin.line}</p>
      <p className={awake ? 'text-sm font-bold text-good' : 'text-sm font-semibold text-ink-2'}>{awake ? COPY.twinAwake : COPY.twinAsleep}</p>
    </Card>
  );
}

function Hint({ children }: { children: ReactNode }) {
  return <p className="rounded-control bg-surface-2 px-3.5 py-2.5 text-sm leading-snug">{children}</p>;
}

function Detail({ item, onGift }: { item: ItemInstance; onGift(item: ItemInstance): void }) {
  const g = useGear();
  const nav = useNav();
  const { busy, run } = useChanges();
  const breaker = useBreakDown();
  const battle = useBattleOpen();
  const [mending, setMending] = useState(false);
  const v = viewItem(item, g.c);
  const mine = item.ownerId === g.me;
  const bag = mine ? g.mine : g.theirs ?? g.mine;
  const worn = bag.wornSet.has(item.uid);
  const twin = twinOfItem(item.baseId, g.c);
  const haul = sameHaul(item, (mine ? g.theirs : g.mine)?.items ?? []);
  const theirCalling = g.theirs?.hero.calling;
  const suits = mine && theirCalling !== undefined && v.callings.includes(theirCalling) && !v.callings.includes(g.mine.hero.calling);
  const kept = Boolean(g.pins[item.uid]);
  const stuck = !g.online || busy !== null || breaker.progress !== null;
  const wornSlot = SLOTS.find((s) => bag.worn[s]?.uid === item.uid);

  const apart = async (): Promise<void> => {
    const gone = await breaker.start([item]);
    if (gone?.length) nav.go('/', { replace: true });
  };
  const keep = (): void => { g.setPin(item.uid, !kept); sfx.play('tap', { pitch: kept ? 0.8 : 1.25 }); haptics.tap(); };

  return (
    <Frame
      title={COPY.itemTitle}
      footer={mine && v.known && (
        <div className="flex flex-col gap-1.5">
          {battle && <p className="text-center text-sm leading-snug text-ink-2">{COPY.battleNote}</p>}
          {worn && wornSlot
            ? <Button block variant="secondary" loading={busy === 'wear'} disabled={stuck} onClick={() => void takeOff(wornSlot, v.name, run)}>{COPY.takeOff}</Button>
            : <Button block loading={busy === 'wear'} disabled={stuck} onClick={() => void wearIt(v, run)}>{COPY.wearIt}</Button>}
        </div>
      )}
    >
      <div className="flex flex-col gap-4 pb-4" data-testid="item">
        <ItemCard item={withoutNote(item)} base={v.base} statValue={v.stat} compact={!v.known} ownerLine={ownerLine(item, g.name)} {...(v.trait ? { trait: v.trait } : {})} />
        {!v.known && <Hint>{COPY.unknownBody}</Hint>}
        {item.note && item.giftedBy && <PaperScrap giver={g.name(item.giftedBy)}>{item.note}</PaperScrap>}
        {mine && (
          <div className="gear-actions" data-testid="actions">
            {mendStep(item, g.c) !== null || item.plus > 0 ? <Button variant="secondary" icon={Hammer} disabled={stuck || !v.known} onClick={() => setMending(true)}>{COPY.mendUp}</Button> : null}
            {v.known && <Button variant="secondary" icon={Gift} disabled={stuck} onClick={() => onGift(item)}>{COPY.wrap}</Button>}
            {canBreak(item, bag.wornSet, g.c) && <Button variant="secondary" icon={Scissors} disabled={stuck} onClick={() => void apart()}>{COPY.breakDown}</Button>}
            <Button variant={kept ? 'primary' : 'secondary'} icon={Pin} aria-pressed={kept} title={COPY.keepHint} onClick={keep}>{kept ? COPY.kept : COPY.keep}</Button>
          </div>
        )}
        {mine && v.known && !worn && <Compare v={v} />}
        {twin && <TwinBlock twin={twin} v={v} mine={mine} />}
        {haul.length > 0 && (
          <Hint>
            {say(haul.length > 1 ? COPY.sameHaulTwo : COPY.sameHaul, {
              who: g.heroName(haul[0]!.ownerId), item: viewItem(haul[0]!, g.c).name, other: haul[1] ? viewItem(haul[1], g.c).name : '',
            })}
          </Hint>
        )}
        {suits && theirCalling && <Hint><strong>{say(COPY.suits, { partner: g.partnerName })}.</strong> {CALLING_LABEL[theirCalling]}: {COPY.suitsBody}</Hint>}
      </div>
      {mine && <MendSheet item={item} open={mending} onClose={() => setMending(false)} />}
    </Frame>
  );
}

export default function Item({ uid }: { uid: string }) {
  const g = useGear();
  const nav = useNav();
  const { progress } = useBreakDown();
  const live = [...g.mine.items, ...(g.theirs?.items ?? [])].find((i) => i.uid === uid);
  // taken apart, it is out of the bag a moment before the result is in: the page stays as it was until then
  const [last, setLast] = useState(live);
  if (live && live !== last) setLast(live);
  const item = live ?? (progress ? last : undefined);

  const [giving, setGiving] = useState<ItemInstance>();
  const [gifting, setGifting] = useState(false);

  // a link straight to a parcel: the string comes first
  const waiting = g.tray.find((e) => e.key === uid);
  const [parcel, setParcel] = useState<Entry | null>(null);
  const [asked, setAsked] = useState(false);
  if (!asked && g.marksReady && item) { setAsked(true); if (waiting) setParcel(waiting); }
  const closeParcel = (): void => { setParcel(null); if (waiting) nav.go('/', { replace: true }); };

  if (!item) {
    return (
      <Frame title={COPY.itemTitle} back="/">
        <EmptyState icon="🌊" title={COPY.goneTitle} body={COPY.goneBody} action={<Button onClick={() => nav.go('/', { replace: true })}>{COPY.backToBag}</Button>} />
      </Frame>
    );
  }
  const unopened = waiting !== undefined || (item.ownerId === g.me && !g.marksReady);
  return (
    <>
      {unopened ? <Frame title={COPY.itemTitle} back="/">{null}</Frame> : <Detail item={item} onGift={(i) => { setGiving(i); setGifting(true); }} />}
      {giving && <GiftSheet key={giving.uid} open={gifting} item={giving} onClose={() => setGifting(false)} />}
      <UnwrapDialog first={parcel} onClose={closeParcel} />
    </>
  );
}
