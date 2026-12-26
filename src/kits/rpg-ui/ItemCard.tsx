import type { JSX, ReactNode } from 'react';
import { cx } from '@/core/ui';
import { ItemIcon } from '@/kits/rpg-art';
import { itemStatPct, type Id, type ItemInstance } from '@/kits/rpg-engine';
import { Notches } from './chips';
import { useRpgUi } from './context';
import { COPY, RARITY_LABEL, SLOT_LABEL, STAT_LABEL, say } from './copy';
import { ArrowGlyph, CheckGlyph, Keep, TwinGlyph } from './glyphs';
import { compareItems } from './item-view';
import { useMotionMode } from './motion';
import type { ItemCardProps, Named } from './types';

const statLine = (item: ItemInstance, value = itemStatPct(item)): string => `${STAT_LABEL[item.stat.id]} +${value}%`;
const fullName = (item: ItemInstance, name: string): string => (item.plus > 0 ? `${name} +${item.plus}` : name);
const Icon = ({ item, art, size }: { item: ItemInstance; art?: Id; size: number }): JSX.Element =>
  <Keep><ItemIcon baseId={item.baseId} art={art} rarity={item.rarity} twin={Boolean(item.twinOf)} size={size} /></Keep>;

function Rarity({ item }: { item: ItemInstance }): JSX.Element {
  return <span className="inline-flex items-center gap-1.5"><Notches n={item.rarity + 1} />{RARITY_LABEL[item.rarity]}</span>;
}

/** The one-row form, shared with RewardSummary. */
export function ItemRow({ item, name, art, value, selected, tight }: { item: ItemInstance; name: string; art?: Id; value?: number; selected?: boolean; tight?: boolean }): JSX.Element {
  return (
    <span className={cx('flex min-h-12 items-center gap-2.5', tight ? 'py-1' : 'px-3 py-1.5')}>
      <Icon item={item} art={art} size={32} />
      <span className="min-w-0 flex-1">
        <span className="block text-sm leading-tight font-bold wrap-anywhere">{fullName(item, name)}</span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-semibold text-ink-2">
          <span className="inline-flex items-center"><Notches n={item.rarity + 1} /><span className="oh-sr">{RARITY_LABEL[item.rarity]}, </span></span>
          <span className="nums">{statLine(item, value)}</span>
        </span>
      </span>
      {selected && <span className="flex-none text-primary"><CheckGlyph size={18} /><span className="oh-sr">{say(COPY.selected)}</span></span>}
    </span>
  );
}

function Side({ head, item, art, name, value, trait }: { head: string; item: ItemInstance; art?: Id; name?: string; value?: number; trait?: Named }): JSX.Element {
  return (
    <span className="flex min-w-0 flex-col items-center gap-1 rounded-control bg-surface-2 p-2.5 text-center">
      <span className="text-xs font-bold text-ink-2">{head}</span>
      <Icon item={item} art={art} size={44} />
      {name && <span className="text-sm leading-tight font-bold wrap-anywhere">{fullName(item, name)}</span>}
      <span className="nums text-sm font-semibold">{statLine(item, value)}</span>
      {trait && <span className="text-xs leading-tight text-ink-2">{trait.name}</span>}
    </span>
  );
}

export function ItemCard(p: ItemCardProps): JSX.Element {
  const { item, base, compareTo, onPress, compareBase, statValue, compareStatValue, ownerLine, compact, selected } = p;
  const { names } = useRpgUi();
  const mode = useMotionMode();
  const lookUp = (id?: Id): Named | undefined => (id ? names?.trait?.(id) : undefined);
  const trait = p.trait ?? lookUp(item.traitId);
  const name = base.name;

  let body: ReactNode;
  if (compact) body = <ItemRow item={item} name={name} art={base.art} value={statValue} selected={selected} />;
  else if (compareTo) {
    const worn = p.compareTrait ?? lookUp(compareTo.traitId);
    const c = compareItems(item, compareTo, statValue, compareStatValue);
    const gains = c.gains && trait;
    const givesUp = c.givesUp && worn;
    body = (
      <span className="flex flex-col gap-2.5 p-3">
        <span className="grid grid-cols-2 gap-2">
          <Side head={say(COPY.thisOne)} item={item} art={base.art} name={name} value={statValue} trait={trait} />
          <Side head={say(COPY.wearingNow)} item={compareTo} art={compareBase?.art ?? names?.itemArt?.(compareTo.baseId)} name={compareBase?.name ?? names?.item?.(compareTo.baseId)} value={compareStatValue} trait={worn} />
        </span>
        <span className="flex flex-col gap-0.5 px-1 text-sm font-bold" data-testid="verdict">
          <span className={cx('flex items-center gap-2 text-base', c.dir === 'up' ? 'text-good' : c.dir === 'down' ? 'text-ink-3' : 'text-ink')}>
            <ArrowGlyph dir={c.dir} size={18} /><span>{c.text}</span>
          </span>
          {gains && <span>{say(COPY.gains, { trait: gains.name }, { maxLen: 60 })}</span>}
          {givesUp && <span className="text-ink-2">{say(COPY.givesUp, { trait: givesUp.name }, { maxLen: 60 })}</span>}
        </span>
        {ownerLine && <span className="px-1 text-sm text-ink-2">{ownerLine}</span>}
      </span>
    );
  } else {
    body = (
      <span className="flex gap-3 p-3.5">
        <Icon item={item} art={base.art} size={44} />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="font-display text-lg leading-tight font-semibold wrap-anywhere">{fullName(item, name)}</span>
          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-bold text-ink-2">
            <Rarity item={item} /><span aria-hidden="true">·</span><span>{SLOT_LABEL[base.slot]}</span><span aria-hidden="true">·</span><span>{say(COPY.itemLevel, { n: item.ilvl })}</span>
            {item.twinOf && <span className="rpgu-tag" data-size="sm" data-tone="both"><TwinGlyph size={13} />{say(COPY.twin)}</span>}
          </span>
          <span className="nums font-display text-base font-semibold">{statLine(item, statValue)}</span>
          {trait && <span className="text-sm leading-snug"><strong className="block font-bold">{trait.name}</strong><span className="text-ink-2">{trait.desc}</span></span>}
          {base.text && <em className="text-sm leading-snug text-ink-2">{base.text}</em>}
          {ownerLine && <span className="text-sm font-semibold text-ink-2">{ownerLine}</span>}
          {item.note && <q className="rounded-control bg-surface-2 px-3 py-1.5 text-sm leading-snug wrap-anywhere">{item.note}</q>}
        </span>
        {selected && <span className="rpgu-card__check"><CheckGlyph size={14} /><span className="oh-sr">{say(COPY.selected)}</span></span>}
      </span>
    );
  }
  if (!onPress) return <div className="rpgu-card" data-selected={selected || undefined}>{body}</div>;
  return (
    <button type="button" className={cx('rpgu-card rpgu-press', mode === 'normal' && 'rpgu-a-press')} data-selected={selected || undefined} aria-pressed={selected} onClick={() => onPress()}>{body}</button>
  );
}
