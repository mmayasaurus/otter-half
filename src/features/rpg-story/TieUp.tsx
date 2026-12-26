// Taking an end, heaving, and holding on (spec 3.8 movements 1 to 3, 4.9).
import { useEffect, useMemo, useRef, useState } from 'react';
import type { JSX } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useSyncedCountdown } from '@/core/live';
import { now } from '@/core/sdk';
import { Button } from '@/core/ui';
import { FrayMascot, MooringKnot, NpcPortrait } from '@/kits/rpg-art-world';
import { HeroFace, Note, endName, pickLine, t } from './parts';
import { PullEnd } from './PullEnd';
import { canSwap, endOf, endProgress, fill, finishStep, frayFinishes, freshPull, heaveLine, lateEnd, lateStep, otherEnd, stepOpen, swapEnds, takeEnd } from './rules/pull';
import type { EndIndex } from './rules/pull';
import { speak, tokensOf } from './rules/walk';
import type { Gate } from './rules/walk';
import { resolvePull } from './script';
import type { Ask, PullModel } from './script';
import type { SBeatOf } from './script';
import { HELD, STRINGS } from './strings';
import { FRAY } from './types';
import type { PullState } from './types';
import { leaveTo } from './Waiting';
import { book, useAct } from './useScene';
import type { Scene } from './useScene';

/** How far my partner's bar would be by now, from the messages alone. */
function useGhostBar(on: boolean, both: boolean, key: string): number {
  const [bar, setBar] = useState(0);
  const together = useRef(both);
  together.current = both;
  useEffect(() => { setBar(0); }, [key]);
  useEffect(() => {
    if (!on) return undefined;
    let last = performance.now();
    const timer = setInterval(() => {
      const at = performance.now();
      const ms = at - last;
      last = at;
      setBar((b) => fill(b, ms, together.current));
    }, 80);
    return () => clearInterval(timer);
  }, [on]);
  return bar;
}

const callKey = (end: EndIndex, step: number, i: number): string => `${end}.${step}.${i}`;

export function TieUp({ scene, gate }: { scene: Scene; gate: Gate }): JSX.Element {
  const act = useAct();
  const calm = useReducedMotion();
  const beat = gate.beat as SBeatOf<'pull'>;
  const { me, page, cast, partnerIn, partner, partnerName } = scene;
  const model = useMemo(() => resolvePull(scene.index, beat.pullId), [scene.index, beat.pullId]);
  const total = model.steps.length;
  const fresh = (): PullState => freshPull(beat.id, model, cast);
  const pull = page.pull?.beat === beat.id ? page.pull : fresh();
  const mine = endOf(pull, me);
  const other: EndIndex = mine === null ? 1 : otherEnd(mine);
  const theirs = pull.ends[other];
  const solo = cast.some((h) => h.id === FRAY);
  const say = (text: string): string => speak(text, tokensOf(page));
  const [bar, setBar] = useState(0);
  const step = mine === null ? 0 : pull.ends[mine].step;
  useEffect(() => { setBar(0); }, [step]);

  const theirPull = scene.live.pull;
  const theyPull = theirPull !== null && theirPull.end === other && theirPull.step === theirs.step && theirs.by !== undefined;
  const together = theyPull && theirPull.step === step;
  const [iPull, setIPull] = useState(false);
  const ghost = useGhostBar(theyPull, iPull && together, `${other}.${theirs.step}`);
  const count = useSyncedCountdown(pull.startAt !== undefined && partnerIn && !calm && pull.startAt > now() - 1500 ? pull.startAt : null);

  const write = (key: string, fn: (p: PullState) => PullState | undefined): void => act.go(key, () => book.editPull(scene.ref, fresh, fn));
  const { send } = scene.live;
  const progress = (end: EndIndex): number => {
    const e = pull.ends[end];
    // Fray's rope end moves when mine does, a little behind
    if (solo && mine !== null && end === other) return endProgress(step, total, bar * 0.8);
    return endProgress(e.step, total, end === mine ? bar : ghost);
  };
  const clues = mine !== null && partnerIn && theirs.by === partner && theirs.step < total
    ? model.steps[theirs.step]!.asks[other].flatMap((a, i) => (a.clue ? [{ clue: a.clue, key: callKey(other, theirs.step, i) }] : [])) : [];
  const state = mine === null ? null : stepOpen(pull, mine, total, partnerIn);
  const stance = scene.stance(true);
  const said = mine !== null && step > 0 ? heaveLine(model, pull, step - 1) : null;

  return (
    <div className="flex flex-col gap-4" data-testid="tieup">
      <div className="flex flex-col gap-1 text-center">
        <h2 className="font-display text-2xl leading-tight font-semibold">{model.title}</h2>
        {step === 0 && <p className="leading-snug text-ink-2">{say(model.intro)}</p>}
      </div>
      <div className="flex flex-col items-center gap-1">
        <MooringKnot regionId={page.regionId} ends={{ a: progress(0), b: progress(1) }} size={320} className="max-w-full" />
        <div className="flex w-full justify-between gap-3 text-sm font-bold" data-testid="ends">
          {([0, 1] as const).map((end) => {
            const hero = cast.find((h) => h.id === pull.ends[end].by);
            return (
              <span key={end} className={`flex min-w-0 items-center gap-1.5 ${end === 1 ? 'flex-row-reverse text-right' : ''}`}>
                {hero && <HeroFace scene={scene} hero={hero} size={32} />}
                <span className="min-w-0"><span className="block wrap-anywhere">{endName(scene, pull, end)}</span><span className="block text-xs font-semibold text-ink-2 wrap-anywhere">{model.ends[end].label}</span></span>
              </span>
            );
          })}
        </div>
      </div>

      {mine === null && (
        <div className="flex flex-col gap-2.5">
          <p className="text-center font-display text-lg font-semibold">{STRINGS.ends}</p>
          {([0, 1] as const).map((end) => {
            const e = model.ends[end];
            const free = pull.ends[end].by === undefined;
            return (
              <button
                key={end} type="button" disabled={!free || act.busy !== null} data-choice={end + 1} aria-label={`${STRINGS.takeEnd}: ${e.label}`}
                onClick={() => {
                  sfx.play('place');
                  haptics.light();
                  write(`end${end}`, (p) => takeEnd(p, end, me, { bothHere: partnerIn, now: now() }));
                }}
                className="flex min-h-16 w-full items-center gap-3 rounded-card bg-surface px-4 py-3 text-left shadow-card active:scale-[0.98] disabled:opacity-55"
              >
                {e.npcId && <NpcPortrait npcId={e.npcId} size={44} decorative />}
                <span className="min-w-0 flex-1"><span className="block font-display text-lg leading-tight font-semibold wrap-anywhere">{e.label}</span>
                  <span className="block text-sm leading-snug text-ink-2 wrap-anywhere">{free ? e.blurb ?? STRINGS.takeEnd : endName(scene, pull, end)}</span></span>
              </button>
            );
          })}
        </div>
      )}

      {said && <p key={step} className="story-rise text-center leading-snug font-semibold" data-testid="heave">{say(said)}</p>}
      {count && !count.done && <p className="text-center font-display text-lg font-semibold" role="status">{t(STRINGS.begins, { n: Math.max(1, count.seconds) })}</p>}
      {calm && pull.startAt !== undefined && partnerIn && step === 0 && state === 'open' && <p className="text-center font-semibold text-ink-2">{STRINGS.begin}</p>}

      {clues.map((c) => (
        <div key={c.key} className="story-rise flex flex-col gap-2 rounded-card bg-pearl-soft p-3">
          <p className="leading-snug"><span className="block text-xs font-bold text-ink-2">{STRINGS.clue}</span>{c.clue}</p>
          {pull.called?.includes(c.key)
            ? <p className="text-sm font-bold text-ink-2">{STRINGS.called}</p>
            : <Button size="sm" variant="secondary" loading={act.busy === 'call'} onClick={() => write('call', (p) => (p.called?.includes(c.key) ? undefined : { ...p, called: [...(p.called ?? []), c.key] }))}>{STRINGS.callAcross}</Button>}
        </div>
      ))}

      {mine !== null && state === 'open' && (
        <PullEnd
          key={`${mine}.${step}`} step={step} total={total} asks={model.steps[step]!.asks[mine]} used={pull.ends[mine].picks} partnerName={partnerName} both={together} busy={act.busy === 'step'}
          clueOf={(ask: Ask, i) => (theirs.by !== partner || !partnerIn || pull.called?.includes(callKey(mine, step, i)) ? ask.clue ?? null : null)}
          onPull={(on) => {
            setIPull(on);
            send({ t: 'pull', end: mine, step, on });
          }}
          onBar={setBar}
          onDone={(picks) => {
            sfx.tone(120, 0.25, { type: 'sawtooth', volume: 0.08 });
            haptics.medium();
            write('step', (p) => {
              const next = finishStep(p, mine, { me, step, picks, total, at: now() });
              if (!next || next.ends[mine].doneAt === undefined || !solo) return next;
              return frayFinishes(next, other, { total, at: now(), partner: null }) ?? next;
            });
          }}
        />
      )}
      {mine !== null && state === 'wait' && <p role="status" className="rounded-card bg-surface-2 px-4 py-3 text-center font-semibold">{t(STRINGS.onRope, { partner: partnerName })}</p>}
      {mine !== null && state === 'done' && theirs.doneAt === undefined && (
        <div className="story-rise flex flex-col items-center gap-3 rounded-card bg-surface p-4 text-center shadow-card" data-testid="held">
          <HeroFace scene={scene} hero={cast.find((h) => h.id === me) ?? cast[0]} size={72} />
          <h3 className="font-display text-xl font-semibold">{STRINGS.heldTitle}</h3>
          <p className="leading-snug text-ink-2">{pickLine(HELD, scene.runId)}</p>
          {partnerIn && theirs.by === partner && <p role="status" className="font-semibold">{t(STRINGS.onRope, { partner: partnerName })}</p>}
          <div className="flex w-full flex-col gap-2">
            {(stance.s === 'released' || stance.s === 'solo') && (
              <Button block size="lg" icon={<FrayMascot mood="bouncy" size={28} decorative />} loading={act.busy === 'fray'}
                onClick={() => write('fray', (p) => frayFinishes(p, other, { total, at: now(), partner }))}>{STRINGS.frayTakes}</Button>
            )}
            <Button block variant="secondary" onClick={() => leaveTo(scene)}>{STRINGS.toMap}</Button>
          </div>
        </div>
      )}
      {mine !== null && canSwap(pull, model) && (
        <Button variant="ghost" loading={act.busy === 'swap'} onClick={() => write('swap', swapEnds)}>{STRINGS.swap}</Button>
      )}
      <Note text={act.note} />
    </div>
  );
}

/** Whether Fray held an end here that I could still take in paw. */
export function latePaw(scene: Scene, pull: PullState | undefined, model: PullModel): EndIndex | null {
  return scene.seat === null ? null : lateEnd(pull, scene.me, model.steps.length);
}

/** Adding my paw to a rope that is tied already (4.9 rule 10). The story does not change. */
export function LatePaw({ scene, model, pull, end, onDone }: { scene: Scene; model: PullModel; pull: PullState; end: EndIndex; onDone(): void }): JSX.Element {
  const act = useAct();
  const total = model.steps.length;
  const step = pull.ends[end].late?.step ?? 0;
  const [bar, setBar] = useState(0);
  const [picks, setPicks] = useState<string[]>([]);
  const progress = endProgress(step, total, bar);
  return (
    <div className="flex flex-col gap-3">
      <MooringKnot regionId={scene.page.regionId} ends={end === 0 ? { a: progress, b: 100 } : { a: 100, b: progress }} size={300} className="mx-auto max-w-full" />
      {step > 0 && step < total && <p key={step} className="story-rise text-center font-semibold">{speak(model.steps[step - 1]!.heave, tokensOf(scene.page))}</p>}
      {step < total && (
        <PullEnd
          key={step} step={step} total={total} asks={model.steps[step]!.asks[end]} used={picks} partnerName={scene.partnerName} both={false} busy={act.busy !== null}
          clueOf={(ask) => ask.clue ?? null} onPull={() => undefined} onBar={setBar}
          onDone={(mine) => act.go('late', async () => {
            await book.edit(scene.ref, (p) => {
              const next = p.pull && lateStep(p.pull, end, { me: scene.me, step, total, at: now() });
              return next && { ...p, pull: next };
            });
            setPicks((was) => [...was, ...mine]);
            setBar(0);
            if (step + 1 === total) onDone();
          })}
        />
      )}
      <Note text={act.note} />
    </div>
  );
}
