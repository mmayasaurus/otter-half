// The strip under the header, and the sheet that explains every number on it and hands out supplies.
import { useEffect, useRef, useState } from 'react';
import type { JSX, ReactNode } from 'react';
import { sfx } from '@/core/fx';
import { Button, Chip, Sheet, toast } from '@/core/ui';
import { HeroPortrait, MaterialIcon } from '@/kits/rpg-art';
import { FrayMascot } from '@/kits/rpg-art-world';
import type { ConditionDef, Id } from '@/kits/rpg-engine';
import { TetherMeter } from '@/kits/rpg-ui';
import { returnSupply, readySupply } from '../data';
import { materialOf, suppliesIn } from '../logic/adapt';
import { total, refusalOf } from '../logic/supplies';
import type { UseRefusal } from '../logic/supplies';
import type { Road } from '../road';
import { say } from '../strings';
import type { Line } from '../strings';
import { GritIcon, PawIcon, tellError } from './bits';

/** Buffs switched on from this very phone: the news line is for the other one. */
const byMe = new Set<Id>();
const buffName = (road: Road, id: Id): string => road.index?.get<ConditionDef>('condition', id)?.name ?? id.replaceAll('-', ' ');

export function PartyStrip({ road, onOpen }: { road: Road; onOpen(): void }): JSX.Element {
  const { exp, party, paired } = road;
  const aboard = total(exp.supplies);
  return (
    <button
      type="button" onClick={onOpen} data-testid="party-strip"
      className="flex min-h-11 w-full flex-none items-center gap-x-2.5 border-b border-line bg-surface px-4 py-1 text-left text-sm font-bold text-ink"
    >
      <span className="oh-sr">{say('party.open')}</span>
      <span className="flex flex-none -space-x-2" aria-hidden="true">
        {party.me && <HeroPortrait look={party.me.look} size={30} />}
        {paired && party.partner ? <HeroPortrait look={party.partner.look} size={30} /> : <FrayMascot mood="bouncy" size={30} decorative still />}
      </span>
      <TetherMeter value={exp.tether} compact />
      <span className="ml-auto flex items-center gap-2.5">
        <span className="nums inline-flex items-center gap-1"><PawIcon size={16} /><span aria-hidden="true">{exp.paws}</span><span className="oh-sr">{say('party.paws', { n: exp.paws })}</span></span>
        <span className="nums inline-flex items-center gap-1"><GritIcon size={16} /><span aria-hidden="true">{exp.grit}</span><span className="oh-sr">{say('party.grit', { n: exp.grit })}</span></span>
        {(aboard > 0 || exp.buffs.length > 0) && (
          <span className={`nums inline-flex items-center gap-1 rounded-pill px-2 py-0.5 ${exp.buffs.length ? 'bg-adventure-soft' : 'bg-surface-2'}`}>
            <span aria-hidden="true"><MaterialIcon id="sturdy-patch" size={16} /></span>
            <span aria-hidden="true">{aboard + exp.buffs.length}</span>
            <span className="oh-sr">{`${say('party.supplies')}: ${aboard}. ${exp.buffs.map((b) => buffName(road, b)).join(', ')}`}</span>
          </span>
        )}
      </span>
    </button>
  );
}

const Row = ({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }): JSX.Element => (
  <li className="flex items-start gap-3">
    <span className="grid size-10 flex-none place-items-center rounded-control bg-surface-2 text-ink-2">{icon}</span>
    <span className="min-w-0 flex-1"><span className="block font-bold">{title}</span><span className="block text-sm leading-snug text-ink-2">{children}</span></span>
  </li>
);
const WHY: Record<UseRefusal, Line> = { 'already-on': 'party.no.on', 'run-open': 'party.no.open', 'full-hands': 'party.no.full', 'none-left': 'party.no.none' };

export function PartySheet({ road, open, onClose }: { road: Road; open: boolean; onClose(): void }): JSX.Element {
  const { exp, index, deps, online } = road;
  const [busy, setBusy] = useState<Id | null>(null);
  const known = suppliesIn(index);
  const aboard = Object.keys(exp.supplies).filter((id) => (exp.supplies[id] ?? 0) > 0).sort();
  const act = (id: Id, work: Promise<boolean>, line: string): void => {
    setBusy(id);
    work.then((done) => { if (done) { sfx.play('pop'); toast(line, { key: 'supplies' }); } }, tellError).finally(() => setBusy(null));
  };
  return (
    <Sheet open={open} onClose={onClose} title={say('party.title')} tone="adventure">
      <div className="flex flex-col gap-5 pb-2">
        {!online && <p role="status" className="rounded-control bg-surface-2 px-3 py-2 text-sm font-semibold">{say('offline.banner')}</p>}
        <section aria-label={say('party.supplies')} className="flex flex-col gap-2">
          <h3 className="font-display text-lg font-semibold">{say('party.supplies')}</h3>
          {aboard.length === 0 && <p className="text-sm text-ink-2">{say('party.supplies.none')}</p>}
          <ul className="flex flex-col gap-3">
            {aboard.map((id) => {
              const def = materialOf(index, id);
              const buff = def?.buffId;
              const why = buff ? refusalOf(exp, id, buff) : 'none-left';
              return (
                <li key={id} className="flex flex-wrap items-center gap-3">
                  <span className="grid size-12 flex-none place-items-center rounded-control bg-surface-2"><MaterialIcon id={id} size={34} /></span>
                  <span className="min-w-[9rem] flex-1">
                    <span className="block font-bold">{`${def?.name ?? id} ×${exp.supplies[id]}`}</span>
                    <span className="block text-sm leading-snug text-ink-2">{why && buff ? say(WHY[why]) : index?.get<ConditionDef>('condition', buff ?? '')?.desc}</span>
                  </span>
                  <Button size="sm" variant="secondary" disabled={!online || why !== null || exp.status !== 'active'} loading={busy === id}
                    onClick={() => { if (buff) { byMe.add(buff); act(id, readySupply(deps, exp.id, id, buff), say('party.used', { supply: def.name })); } }}>{say('party.use')}</Button>
                </li>
              );
            })}
          </ul>
          {exp.buffs.length > 0 && (
            <div className="flex flex-col gap-2 rounded-card bg-adventure-soft p-3">
              <h4 className="text-sm font-bold">{say('party.on')}</h4>
              <ul className="flex flex-col gap-2">
                {exp.buffs.map((id) => {
                  const from = known.find((m) => m.buffId === id);
                  return (
                    <li key={id} className="flex flex-wrap items-center gap-2">
                      <Chip tone="adventure">{buffName(road, id)}</Chip>
                      <span className="min-w-[8rem] flex-1 text-sm leading-snug">{index?.get<ConditionDef>('condition', id)?.desc}</span>
                      {from && !exp.openRunId && exp.status === 'active' && (
                        <Button size="sm" variant="ghost" disabled={!online} loading={busy === id} onClick={() => act(id, returnSupply(deps, exp.id, from.id, id), say('party.returned'))}>{say('party.back')}</Button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>
        <ul className="flex flex-col gap-3">
          <Row icon={<PawIcon />} title={say('party.paws', { n: exp.paws })}>{say('party.paws.what')}</Row>
          <Row icon={<GritIcon />} title={say('party.grit', { n: exp.grit })}>{say('party.grit.what')}</Row>
          <Row icon={<span className="nums font-bold">{exp.tether}</span>} title={say('party.tether', { n: exp.tether })}>{say('party.tether.what')}</Row>
          {road.ch?.condition && <Row icon={<span aria-hidden="true">~</span>} title={road.ch.condition.name}>{road.ch.condition.desc}</Row>}
        </ul>
      </div>
    </Sheet>
  );
}

/** A line when the partner got a supply ready while we are both looking at the map. */
export function useSupplyNews(road: Road): void {
  const { exp, index, paired, theirName, party } = road;
  const before = useRef(exp);
  useEffect(() => {
    const was = before.current;
    before.current = exp;
    if (was.id !== exp.id || was === exp || !paired || !party.partnerHere || exp.openRunId !== was.openRunId) return;
    const fresh = exp.buffs.find((b) => !was.buffs.includes(b));
    const supply = fresh && suppliesIn(index).find((m) => m.buffId === fresh);
    if (fresh && byMe.delete(fresh)) return;
    if (supply) toast(say('party.used.theirs', { partner: theirName, supply: supply.name }), { key: 'supplies' });
  }, [exp, index, paired, theirName, party.partnerHere]);
}
