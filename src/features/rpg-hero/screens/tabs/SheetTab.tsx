import { useState, type JSX } from 'react';
import { ArrowRight, Heart, Shield, Zap } from 'lucide-react';
import { sfx } from '@/core/fx';
import { go } from '@/core/nav';
import { Badge, Button, Card, EmptyState, ListRow, Section, Sheet } from '@/core/ui';
import { CallingCrest, describeLook, HeroFigure, ItemIcon, SlotGlyph } from '@/kits/rpg-art';
import { SLOTS, TRAITS, type ItemInstance, type Slot } from '@/kits/rpg-engine';
import { rpgLinks, useAssists, useEquipped } from '@/kits/rpg-save';
import { CALLING_LABEL, ItemCard, SLOT_LABEL, STAT_LABEL, TRAIT_LABEL } from '@/kits/rpg-ui';
import { say, SHEET } from '../../content/copy';
import { checkBonuses, gearArt, itemOf, knackOf, sentenceOf, skillOf } from '../../core';
import { statRows, type Pending, type StatRow } from '../../growth';
import { Backdrop } from '../../parts/Backdrop';
import { PairPanel } from '../../parts/PairPanel';
import { TraitPips } from '../../parts/TraitPips';
import { has } from '../../saveReads';
import { EditSheet, type EditWhat } from '../EditSheets';
import type { TabProps } from './types';

type StatKey = 'poise' | 'power' | 'ward';
const STATS: readonly { k: StatKey; icon: typeof Heart; about: keyof typeof SHEET }[] = [
  { k: 'poise', icon: Heart, about: 'statPoise' }, { k: 'power', icon: Zap, about: 'statPower' }, { k: 'ward', icon: Shield, about: 'statWard' },
];
const ROW_NAME = { base: SHEET.rowBase, knacks: SHEET.rowKnacks, gear: SHEET.rowGear };

function pendingLine(p: Pending): string {
  if (p.kind === 'knack') return say(SHEET.knackCard);
  if (p.kind === 'path') return say(SHEET.pathCard);
  return say(p.kind === 'trait' ? SHEET.traitCard : SHEET.skillCard, { n: p.n });
}

function StatSheet({ k, rows, onClose }: { k: StatKey; rows: StatRow[]; onClose(): void }): JSX.Element {
  const about = STATS.find((s) => s.k === k)!.about;
  const total = rows.reduce((n, r) => n + r[k], 0);
  return (
    <Sheet open onClose={onClose} title={STAT_LABEL[k]} description={say(SHEET[about] as typeof SHEET.statPoise)} tone="adventure">
      <dl className="flex flex-col gap-1.5 pb-2">
        {rows.filter((r) => r[k] !== 0).map((r) => (
          <div key={r.from} className="flex items-baseline justify-between gap-3 rounded-control bg-surface-2 px-3 py-2.5">
            <dt>{say(ROW_NAME[r.from])}</dt><dd className="nums font-bold">{r.from === 'base' ? r[k] : r[k] > 0 ? `+${r[k]}` : r[k]}</dd>
          </div>
        ))}
        <div className="flex items-baseline justify-between gap-3 border-t-2 border-line px-3 pt-2.5 font-display text-lg font-semibold">
          <dt>{say(SHEET.rowTotal)}</dt><dd className="nums">{total}</dd>
        </div>
      </dl>
    </Sheet>
  );
}

export function SheetTab({ w, hero, mine, pending, goTab }: TabProps): JSX.Element {
  const { c, party, camp, me, partner, partnerName, myHero, theirHero } = w;
  const [stat, setStat] = useState<StatKey>();
  const [slot, setSlot] = useState<Slot>();
  const [edit, setEdit] = useState<EditWhat | null>(null);
  const worn = useEquipped(hero.memberId);
  const otherWorn = useEquipped((mine ? partner?.id : me.id) ?? 'nobody');
  const assists = useAssists(hero.memberId);
  const art = gearArt(c, worn);
  const list = (g: Partial<Record<Slot, ItemInstance>>): ItemInstance[] => SLOTS.flatMap((s) => (g[s] ? [g[s]] : []));
  const knacks = camp?.knacks ?? [];
  const rows = statRows(c, hero, party.level, knacks, list(worn), list(otherWorn));
  const total = (k: StatKey): number => rows.reduce((n, r) => n + r[k], 0);
  const bonuses = checkBonuses(c, worn);
  const open = slot ? worn[slot] : undefined;
  const base = itemOf(c, open?.baseId);

  return (
    <div className="flex flex-col gap-6 *:mt-0">
      <Card padded={false} className="overflow-hidden">
        <Backdrop className="flex h-40 items-end justify-center pb-1">
          <HeroFigure look={hero.look} gearArt={art} size={144} pose={mine ? 'idle' : 'wave'} title={describeLook(hero.look, { name: hero.name, gearArt: art, pose: mine ? 'idle' : 'wave' })} />
        </Backdrop>
        <div className="flex flex-col items-center gap-1.5 px-4 pt-3 pb-4 text-center">
          <h2 className="font-display text-2xl leading-tight font-semibold" data-testid="hero-name">{hero.name}</h2>
          <p className="flex items-center gap-1.5 text-sm font-bold"><CallingCrest calling={hero.calling} size={24} />{CALLING_LABEL[hero.calling]}</p>
          <p className="text-sm text-balance text-ink-2">{sentenceOf(c, hero)}</p>
        </div>
      </Card>

      {mine && pending.length > 0 && (
        <div className="flex flex-col gap-2" data-testid="pending">
          {pending.slice(0, 2).map((p) => (
            <Card key={p.kind} tone="shell" padded="sm" onClick={() => goTab(p.tab)}>
              <span className="flex min-h-8 items-center gap-3 text-left"><span className="min-w-0 flex-1 font-bold">{pendingLine(p)}</span><ArrowRight size={18} className="flex-none" aria-hidden /></span>
            </Card>
          ))}
        </div>
      )}

      <div className="grid grid-cols-3 gap-2.5">
        {STATS.map(({ k, icon: Icon }) => (
          <Card key={k} padded="sm" onClick={() => { sfx.play('tap'); setStat(k); }} aria-label={`${STAT_LABEL[k]} ${total(k)}`}>
            <span className="flex flex-col items-center gap-0.5">
              <span className="flex items-center gap-1 text-sm font-bold text-ink-2"><Icon size={14} aria-hidden />{STAT_LABEL[k]}</span>
              <span className="nums font-display text-2xl leading-tight font-semibold" data-stat={k}>{total(k)}</span>
            </span>
          </Card>
        ))}
      </div>

      <Section title="Traits">
        <Card padded="sm">
          <ul className="flex flex-col divide-y divide-line">
            {TRAITS.map((t) => (
              <li key={t} className="flex flex-col gap-0.5 py-2 first:pt-0.5 last:pb-0.5">
                <span className="flex items-center justify-between gap-3">
                  <span className="font-bold">{TRAIT_LABEL[t]}<span className="sr-only">, {hero.traits[t]} of 4</span></span><TraitPips value={hero.traits[t]} />
                </span>
                {bonuses.filter((b) => b.trait === t || b.trait === 'any').map((b) => (
                  <span key={b.item} className="text-sm text-ink-2">{say(b.withPaw ? SHEET.checkPaw : SHEET.checkGear, { n: b.n, item: b.item })}</span>
                ))}
              </li>
            ))}
          </ul>
        </Card>
      </Section>

      <Section title="Gear">
        <div className="grid grid-cols-2 gap-2.5">
          {SLOTS.map((s) => {
            const item = worn[s];
            const b = itemOf(c, item?.baseId);
            return (
              <Card key={s} padded="sm" variant={item ? 'raised' : 'outline'} onClick={() => { sfx.play('tap'); setSlot(s); }}>
                <span className="flex items-center gap-2.5 text-left">
                  {item && b ? <ItemIcon baseId={b.id} art={b.art} rarity={item.rarity} plus={item.plus} twin={Boolean(b.twin)} size={44} /> : <SlotGlyph slot={s} size={44} />}
                  <span className="min-w-0"><span className="block text-xs font-bold text-ink-2">{SLOT_LABEL[s]}</span><span className="block text-sm leading-tight font-semibold wrap-anywhere">{b?.name ?? 'Empty'}</span></span>
                </span>
              </Card>
            );
          })}
        </div>
      </Section>

      {myHero && theirHero && (
        <Section title={say(SHEET.together)}>
          <PairPanel c={c} mine={myHero.calling} theirs={theirHero.calling} partner={partnerName} />
          {knacks.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">{knacks.map((id) => <Badge key={id} tone="pearl">{knackOf(c, id)?.name ?? id}</Badge>)}</div>
          )}
        </Section>
      )}

      {partner && (
        <Section title={say(SHEET.banked)} action={<span className="nums text-sm font-bold text-ink-2">{say(SHEET.bankedCount, { n: assists.tokens.length, cap: assists.cap })}</span>}>
          {assists.tokens.length > 0 ? (
            <ul className="flex flex-col gap-1">
              {assists.tokens.map((t) => <li key={t.id}>{say(SHEET.bankedFor, { partner: mine ? partnerName : me.name, skill: skillOf(c, t.skillId)?.name ?? 'A skill' })}</li>)}
            </ul>
          ) : <p className="text-sm text-ink-2">{mine ? say(SHEET.bankedNone, { partner: partnerName }) : say(SHEET.bankedNoneTheirs)}</p>}
        </Section>
      )}

      {mine && (
        <Card padded={false} data-testid="edit-row">
          <ListRow title={say(SHEET.editName)} subtitle={hero.name} onClick={() => setEdit('name')} />
          <ListRow title={say(SHEET.editColors)} subtitle={<span className="inline-flex gap-1 align-middle">{[hero.look.palette.main, hero.look.palette.accent, hero.look.palette.trim].map((x, i) => <span key={i} className="size-4 rounded-full border border-line-strong" style={{ background: x }} />)}</span>} onClick={() => setEdit('colors')} />
          <ListRow title={say(SHEET.editTemper)} subtitle={hero.temperaments.map((t) => c.get<{ id: string; name: string }>('temperament', t)?.name ?? t).join(', ')} onClick={() => setEdit('temper')} />
        </Card>
      )}

      {stat && <StatSheet k={stat} rows={rows} onClose={() => setStat(undefined)} />}
      <Sheet
        open={slot !== undefined} onClose={() => setSlot(undefined)} title={slot ? SLOT_LABEL[slot] : ''} tone="adventure"
        footer={mine && open && has('rpg-gear') ? <Button block variant="secondary" onClick={() => { const uid = open.uid; setSlot(undefined); go(rpgLinks.gear(uid)); }}>{say(SHEET.kitbag)}</Button> : undefined}
      >
        <div className="pb-3">
          {open && base ? <ItemCard item={open} base={base} /> : slot && <EmptyState compact icon={<SlotGlyph slot={slot} size={56} />} title={say(SHEET.emptySlot)} body={say(SHEET.emptySlotBody)} />}
        </div>
      </Sheet>
      {mine && <EditSheet what={edit} hero={hero} theirs={theirHero} onClose={() => setEdit(null)} />}
    </div>
  );
}
