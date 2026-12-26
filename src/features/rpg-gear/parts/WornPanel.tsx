// Who is wearing what: the Tender in the middle, two slots on either side, and the three numbers underneath.
import { useEffect, useRef, useState } from 'react';
import { haptics, sfx } from '@/core/fx';
import type { Slot } from '@/kits/rpg-engine';
import { HeroFigure, ItemIcon, SlotGlyph } from '@/kits/rpg-art';
import type { Pose } from '@/kits/rpg-art';
import { SLOT_LABEL, STAT_LABEL } from '@/kits/rpg-ui';
import { COPY, say } from '../copy';
import { useGear } from '../gear-context';
import type { Bag } from '../gear-context';
import { twinById, viewItem } from '../logic/adapt';
import type { Worn } from '../logic/bag';
import { RibbonGlyph } from './bits';

const LEFT: readonly Slot[] = ['tool', 'garb'];
const RIGHT: readonly Slot[] = ['charm', 'memento'];
const HELLO: readonly Pose[] = ['wave', 'ready', 'sit'];
const CHEER_MS = 1100;
const HELLO_MS = 1600;

/** Art ids of what shows on the figure. */
export function useGearArt(worn: Worn): string[] {
  const { c } = useGear();
  return (['tool', 'garb', 'charm'] as const).flatMap((slot) => (worn[slot] ? [viewItem(worn[slot], c).art] : []));
}

function Tile({ slot, bag, mine, onItem, onSlot }: { slot: Slot; bag: Bag; mine: boolean; onItem(uid: string): void; onSlot(slot: Slot): void }) {
  const { c } = useGear();
  const item = bag.worn[slot];
  const label = SLOT_LABEL[slot];
  if (!item) {
    const inside = <><span className="gear-tile__box" data-slot-tile={mine ? slot : undefined}><SlotGlyph slot={slot} size={30} /></span><span className="gear-tile__name" aria-hidden="true">{COPY.empty}</span></>;
    return mine
      ? <button type="button" className="gear-tile" data-empty="" aria-label={say(COPY.emptySlotName, { slot: label })} onClick={() => onSlot(slot)}>{inside}</button>
      : <div className="gear-tile" data-empty="" role="img" aria-label={say(COPY.emptySlotName, { slot: label })}>{inside}</div>;
  }
  const v = viewItem(item, c);
  return (
    <button type="button" className="gear-tile" aria-label={`${say(COPY.wornSlotName, { slot: label, item: v.name })}${item.giftedBy ? `, ${COPY.badgeGift}` : ''}`} onClick={() => onItem(item.uid)}>
      <span className="gear-tile__box" data-slot-tile={mine ? slot : undefined}>
        <span key={item.uid} className="gear-a-in"><ItemIcon baseId={item.baseId} art={v.art} rarity={item.rarity} plus={item.plus} twin={Boolean(item.twinOf)} size={52} /></span>
        {item.giftedBy && <span className="gear-badge" data-badge="gift"><RibbonGlyph size={12} /></span>}
      </span>
      <span className="gear-tile__name" aria-hidden="true">{label}</span>
    </button>
  );
}

const Rings = () => (
  <svg width={22} height={16} viewBox="0 0 22 16" fill="none" stroke="currentColor" strokeWidth={2.4} aria-hidden="true" className="mt-0.5 flex-none">
    <circle cx="7.5" cy="8" r="5.4" /><circle cx="14.5" cy="8" r="5.4" />
  </svg>
);

/** Poise, Power and Ward as battles use them, and what the pair of us wakes up. */
export function StatStrip({ bag }: { bag: Bag }) {
  const { statsOf, c } = useGear();
  const stats = statsOf(bag.hero.memberId);
  if (!stats) return null;
  const twins = stats.twins.map((id) => twinById(id, c)).filter((t) => t !== undefined);
  return (
    <div className="flex flex-col gap-2">
      <dl aria-label={COPY.statsLabel} data-testid="stats" className="grid grid-cols-3 divide-x divide-line rounded-control bg-surface-2 py-2">
        {(['poise', 'power', 'ward'] as const).map((id) => (
          <div key={id} className="flex min-w-0 flex-col items-center px-1">
            <dt className="text-xs font-bold text-ink-2">{STAT_LABEL[id]}</dt>
            <dd className="nums font-display text-xl leading-tight font-semibold" data-stat={id}>{stats[id]}</dd>
          </div>
        ))}
      </dl>
      {twins.map((t) => (
        <p key={t.id} className="flex items-start gap-2 px-1 text-sm leading-snug" data-testid="twin-line">
          <span className="text-accent"><Rings /></span><span><strong>{t.name}:</strong> {t.line}</span>
        </p>
      ))}
      {stats.cherished && (
        <p className="flex items-start gap-2 px-1 text-sm leading-snug" data-testid="cherished"><span className="mt-0.5 text-accent"><RibbonGlyph size={16} /></span>{COPY.cherished}</p>
      )}
    </div>
  );
}

export function WornPanel({ bag, mine, onItem, onSlot }: { bag: Bag; mine: boolean; onItem(uid: string): void; onSlot(slot: Slot): void }) {
  const art = useGearArt(bag.worn);
  const [act, setAct] = useState<{ pose: Pose; touched?: boolean; for: number } | null>(mine ? null : { pose: 'wave', for: HELLO_MS });
  const hello = useRef(0);
  // a new thing on: one cheer, and a softer face when it was a gift
  const before = useRef(bag.wornSet);
  useEffect(() => {
    const fresh = Object.values(bag.worn).find((i) => !before.current.has(i.uid));
    before.current = bag.wornSet;
    if (fresh) setAct({ pose: 'cheer', touched: fresh.giftedBy !== undefined, for: CHEER_MS });
  }, [bag.worn, bag.wornSet]);
  useEffect(() => {
    if (!act) return;
    const timer = setTimeout(() => setAct(null), act.for);
    return () => clearTimeout(timer);
  }, [act]);
  const greet = (): void => {
    setAct({ pose: HELLO[hello.current % HELLO.length]!, for: HELLO_MS });
    hello.current += 1;
    sfx.play('tap');
    haptics.tap();
  };
  const tiles = (slots: readonly Slot[]) => (
    <div className="gear-worn__col">{slots.map((slot) => <Tile key={slot} slot={slot} bag={bag} mine={mine} onItem={onItem} onSlot={onSlot} />)}</div>
  );
  return (
    <section className="flex flex-col gap-2.5" data-testid="worn">
      <div className="gear-worn">
        <svg className="gear-worn__scene" viewBox="0 0 320 130" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 58C50 42 96 48 150 56 214 66 262 46 320 54V130H0Z" fill="var(--oh-cove)" opacity="0.16" />
          <path d="M0 78C44 68 104 74 160 80 220 86 276 70 320 76V130H0Z" fill="var(--oh-cove)" opacity="0.18" />
          <path d="M0 104C70 84 128 86 172 94 226 104 270 92 320 100V130H0Z" fill="var(--oh-shell)" opacity="0.34" />
          <g stroke="var(--oh-adventure)" strokeWidth="2" strokeLinecap="round" opacity="0.55" fill="none">
            <path d="M104 104Q101 96 95 93M106 104Q106 94 109 89M212 108Q212 99 207 95M214 108Q217 100 223 98" />
          </g>
        </svg>
        <div className="gear-worn__row">
          {tiles(LEFT)}
          <button type="button" className="gear-worn__me" aria-label={say(COPY.figureTap, { hero: bag.hero.name })} onClick={greet}>
            <HeroFigure
              look={bag.hero.look} gearArt={art} size={168} pose={act?.pose ?? 'idle'}
              {...(act?.touched ? { expression: 'touched' as const } : {})}
              title={mine ? COPY.figureMine : say(COPY.figureTheirs, { partner: bag.hero.name })}
            />
          </button>
          {tiles(RIGHT)}
        </div>
      </div>
      <StatStrip bag={bag} />
    </section>
  );
}
