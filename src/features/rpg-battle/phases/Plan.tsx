// Choose a move, see what it will do, seal it. Everything here is a plain value; the engine is asked one floor up.
import { useEffect, useState, type JSX } from 'react';
import { Button, cx } from '@/core/ui';
import { SkillIcon } from '@/kits/rpg-art';
import type { ActionOption, BattleState, ContentIndex, HeroLook, Id, Signal, Tempo } from '@/kits/rpg-engine';
import { FrayBanner, SIGNAL_INFO, SignalBadge, SkillCard } from '@/kits/rpg-ui';
import type { DraftView } from '../hooks/useDraft';
import type { Lesson } from '../logic/lessons';
import type { OrderView } from '../logic/order';
import type { PreviewText } from '../logic/preview';
import { answered, type Half, type Offer, type SpliceVersion } from '../logic/splice';
import type { Seat, Slot, SlotIndex } from '../logic/types';
import { LessonCard } from '../parts/LessonCard';
import { OrderRibbon } from '../parts/OrderRibbon';
import { iconOf } from '../parts/PlanRows';
import { SpliceCard, SpliceOffer } from '../parts/SpliceCard';
import { Tray } from '../parts/Tray';
import { say, T } from '../strings';
import { PhaseBody, PhaseFooter } from './frame';

export interface PlanProps {
  d: DraftView; c: ContentIndex; state: BattleState; me: Seat; names: Record<string, string>; looks: Record<Seat, HeroLook | undefined>;
  round: number; max: 1 | 3; tempo: Tempo; partnerName: string; partnerHere: boolean; theirsLocked: boolean; theirSignals: readonly Signal[];
  offer: Offer | null; reach: Half | null; openDraft: string;
  fray: { heroName: string; rule?: string; ruleIndex?: number } | null; canFray: boolean; onFray(): void;
  versions: readonly SpliceVersion[]; cost: number; hot: ReadonlySet<Id>; basicName: string; slotName(s: Slot): string;
  preview: PreviewText | null; warning: string | null; timing: string | null; order: OrderView; lands: number;
  assists: readonly { id: string; skillId: Id }[]; assistRow: { text: string; targets: { uid: string; name: string }[]; target: string } | null;
  onAssist(id: string | null): void; onAssistAim(uid: string): void;
  lesson: Lesson | null; onLesson(): void; onDetails(): void; onSignal(): void; onSeal(): void; sealing: boolean; onTakeEnd(): void;
}

/** Spoken a little later than shown, so that running a thumb along the tray does not chatter. */
function useSpoken(text: string): string {
  const [said, setSaid] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setSaid(text), 400);
    return () => clearTimeout(timer);
  }, [text]);
  return said;
}

export function Plan(p: PlanProps): JSX.Element {
  const { d, c, state, me, names, partnerName, max, round } = p;
  const { draft, slot, options } = d;
  const active = Math.min(draft.active, draft.slots.length) as SlotIndex;
  const other: Seat = me === 'a' ? 'b' : 'a';
  const down = Boolean(state.units.find((u) => u.uid === me)?.frazzled);
  const biscuit = down && active === 0;
  const spoken = useSpoken([p.preview?.main, p.warning, p.timing].filter(Boolean).join(' '));
  const pick = (o: ActionOption): void => {
    if (slot && slot.use === o.use && slot.splice === o.splice) p.onDetails();
    else d.pick(o);
  };
  const signal = draft.signals.at(-1);
  const mayAdd = max === 3 && draft.slots.length > 0 && draft.slots.length < 3 && active === draft.slots.length - 1;

  return (
    <PhaseBody label={say(T.moves)} className="!gap-2.5">
      {p.fray ? <div className="-mx-3 -mt-2.5"><FrayBanner heroName={p.fray.heroName} {...(p.fray.rule && { rule: p.fray.rule })} {...(p.fray.ruleIndex !== undefined && { ruleIndex: p.fray.ruleIndex })} /></div> : (
        <div className="flex min-h-8 flex-wrap items-center gap-x-2 gap-y-1 text-sm leading-snug font-semibold" role="status">
          {p.theirsLocked ? <><ShellGlyph /><span>{say(T.hasSealed, { partner: partnerName })}</span>{p.theirSignals.map((s) => <SignalBadge key={s} signal={s} fromName={partnerName} />)}</>
            : p.partnerHere ? <><span className="rpgb-dots" aria-hidden="true"><i /><i /><i /></span><span>{say(p.reach ? T.reaching : T.choosing, { partner: partnerName })}</span></>
              : <span className="text-ink-2">{say(T.notHere, { partner: partnerName })}</span>}
          {p.openDraft && <span className="w-full text-ink-2">{say(T.draftIs, { partner: partnerName, list: p.openDraft })}</span>}
          {!p.theirsLocked && !p.partnerHere && p.canFray && <Button size="sm" variant="secondary" onClick={p.onFray}>{say(T.withFray)}</Button>}
        </div>
      )}
      {p.offer && !down && <SpliceOffer offer={p.offer} partnerName={partnerName} taken={answered(p.offer, draft.slots)} canTake={!answered(p.offer, draft.slots)} onTake={p.onTakeEnd} />}

      {max === 3 && (
        <div className="flex gap-1.5" role="group" aria-label={say(T.rounds)}>
          {([0, 1, 2] as const).map((i) => {
            const s = draft.slots[i];
            const can = i <= draft.slots.length;
            return (
              <button
                key={i} type="button" className="rpgb-slot" data-on={i === active || undefined} data-empty={!s || undefined} aria-pressed={i === active} disabled={!can} onClick={() => d.open(i)}
                aria-label={`${say(T.round, { n: round + i })}: ${s ? p.slotName(s) : say(T.add)}${p.lands === i ? `, ${say(T.windingUp)}` : ''}`}
              >
                <span className="flex items-center gap-1 text-xs leading-none font-bold text-ink-2">{say(T.round, { n: round + i })}{p.lands === i && <CoilGlyph />}</span>
                <span className="flex w-full min-w-0 items-center justify-center gap-1 text-xs leading-none font-bold">
                  {s ? <><SkillIcon id={iconOf(c, s.use)} size={18} /><span className="truncate">{s.targets[0] && s.targets[0] !== me ? names[s.targets[0]] : p.slotName(s)}</span></> : say(T.add)}
                </span>
              </button>
            );
          })}
        </div>
      )}
      {slot?.carried && <p className="text-xs font-semibold text-ink-2">{say(T.fromLast)}</p>}
      {d.at.over && active > 0 && <p className="text-xs font-semibold text-ink-2">{say(T.maybeOver)}</p>}
      {d.at.raised && active > 0 && <p className="text-xs font-semibold text-ink-2">{say(T.ifUp, { partner: partnerName })}</p>}

      {biscuit ? (
        <div className="rpgb-biscuit" data-selected>
          <span className="text-3xl" aria-hidden="true">🍪</span>
          <span><b className="block font-display text-base">{say(T.biscuit)}</b><span className="text-sm leading-snug text-ink-2">{say(T.biscuitBody, { hero: names[me] ?? '' })}</span></span>
        </div>
      ) : (
        <>
          {p.assists.length > 0 && (
            <div className="flex flex-col gap-1.5">
              {p.assistRow ? (
                <div className="rpgb-gift">
                  <p className="text-sm font-bold">{p.assistRow.text}</p>
                  {p.assistRow.targets.length > 1 && (
                    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={say(T.chooseTarget)}>
                      {p.assistRow.targets.map((t) => <button key={t.uid} type="button" role="radio" aria-checked={t.uid === p.assistRow!.target} className={cx('rpgb-pill', t.uid === p.assistRow!.target && 'rpgb-pill--on')} onClick={() => p.onAssistAim(t.uid)}>{t.name}</button>)}
                    </div>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => p.onAssist(null)}>{say(T.assistDrop)}</Button>
                </div>
              ) : p.assists.map((a) => {
                const def = c.skill(a.skillId);
                return (
                  <div key={a.id} className="rpgb-gift">
                    <p className="text-xs font-bold text-ink-2">{say(T.assistFrom, { partner: partnerName, skill: def.name })}</p>
                    <SkillCard skill={def} dense />
                    <Button size="sm" variant="secondary" onClick={() => p.onAssist(a.id)}>{say(T.assistTake)}</Button>
                  </div>
                );
              })}
            </div>
          )}
          {p.versions.length > 0 && <SpliceCard versions={p.versions} partnerName={partnerName} cost={p.cost} chosen={slot?.use === 'splice' ? slot.splice : undefined} withFray={p.fray !== null} reaching={p.reach} onPick={(v) => v.option && pick(v.option)} />}
          <Tray options={options} c={c} chosen={slot} hot={p.hot} basicName={p.basicName} partnerHero={names[other] ?? partnerName} partnerDown={Boolean(d.at.state.units.find((u) => u.uid === other)?.frazzled)} onPick={pick} onHold={(o) => { d.pick(o); p.onDetails(); }} />
        </>
      )}

      {/* under the moves: a lesson never stands between a thumb and the thing it teaches */}
      {p.lesson && <LessonCard lesson={p.lesson} onDone={p.onLesson} />}
      {slot && !biscuit && p.preview && (
        <div className="rpgb-preview" data-testid="preview">
          <p className="text-[0.9375rem] leading-snug font-semibold">{p.preview.main}</p>
          {[...p.preview.warnings, p.warning].map((w) => w && <p key={w} className="text-sm leading-snug font-semibold text-warn">{w}</p>)}
          {p.timing && <p className="text-sm leading-snug text-ink-2">{p.timing}</p>}
          {slot.use === 'splice' && slot.orElse && (
            <p className="flex flex-wrap items-center gap-1.5 text-sm">
              <span className="text-ink-2">{say(T.orElse)}</span>
              {(['basic', 'guard'] as const).map((k) => <button key={k} type="button" className={cx('rpgb-pill', slot.orElse!.use === k && 'rpgb-pill--on')} aria-pressed={slot.orElse!.use === k} onClick={() => d.fallback(k)}>{k === 'basic' ? p.basicName : 'Guard'}</button>)}
            </p>
          )}
          <p className="flex flex-wrap gap-x-3 text-xs font-semibold text-ink-2">
            <button type="button" className="rpgb-link" onClick={p.onDetails}>{say(T.details)}</button>
            {draft.slots.length > 0 && max === 3 && <button type="button" className="rpgb-link" onClick={() => d.clear(active)}>{say(T.clearRound, { n: round + active })}</button>}
          </p>
        </div>
      )}
      {mayAdd && <Button block size="sm" variant="secondary" onClick={() => d.open(draft.slots.length as SlotIndex)}>{say(T.addRound, { n: round + draft.slots.length })}</Button>}
      <OrderRibbon view={p.order} state={state} c={c} me={me} looks={p.looks} names={names} partnerName={partnerName} sealed={p.theirsLocked} />
      <p className="oh-sr" aria-live="polite">{spoken}</p>

      <PhaseFooter>
        <div className="flex items-center gap-2">
          <Button variant="secondary" className="flex-none" aria-label={signal ? `${say(T.signal)}: ${SIGNAL_INFO[signal].label}` : say(T.signalTitle)} onClick={p.onSignal}>{signal ? <span className="block max-w-28 truncate">{SIGNAL_INFO[signal].label}</span> : say(T.signal)}</Button>
          <Button block size="lg" className="min-w-0 flex-1" disabled={!draft.slots.length} loading={p.sealing} onClick={p.onSeal}>{say(!draft.slots.length ? T.pickFirst : p.tempo === 'echo' ? T.sealGo : T.seal)}</Button>
        </div>
      </PhaseFooter>
    </PhaseBody>
  );
}
const ShellGlyph = (): JSX.Element => <svg width="20" height="20" viewBox="0 0 24 24" className="flex-none text-shell" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20C5 18 3 13 4 9c2-5 14-5 16 0 1 4-1 9-8 11zM12 20V6M12 20 7 7M12 20l5-13" /></svg>;
export const CoilGlyph = (): JSX.Element => <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M8 8c1-1 2.600 0 2.400 1.600-.3 2-3 2.600-4.600 1.200C3.800 9 4.600 5 8 4.200c3.600-.7 6 2 5.800 5.200" /></svg>;
