// One errand: who asked, a rope with its steps, and a single button that always says what happens next.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { Button, Card, toast } from '@/core/ui';
import { MaterialIcon } from '@/kits/rpg-art';
import { RegionBackdrop } from '@/kits/rpg-art-world';
import { hash32 } from '@/kits/rpg-engine';
import type { Id, NodeKind } from '@/kits/rpg-engine';
import { useItems, useRun } from '@/kits/rpg-save';
import type { GrantReceipt, QuestDoc } from '@/kits/rpg-save';
import { RewardSummary, RpgNotice, RpgScreen, rpgSfx } from '@/kits/rpg-ui';
import { beginErrand, bring, errandPath, handIn } from './actions';
import { currentIndex, handedBy, stepAction, stepProgress } from './errands';
import type { StepAction } from './errands';
import { CLOSINGS, FEED_BOTH, FEED_ONE } from './lines';
import type { Errand as ErrandDef } from './model';
import { Banner, Giver, enter, usePace } from './parts';
import { useAct, useSlate } from './context';
import { T, say, sayText } from './strings';
import type { Line } from './strings';

/** The pack's own closing line, or one of the house's; always the same one for an errand. */
export const closingOf = (e: Pick<ErrandDef, 'id' | 'closing'>): string => e.closing ?? CLOSINGS[hash32(e.id) % CLOSINGS.length]!;

export function ErrandPage({ id }: { id: Id }): ReactNode {
  const { errands, quests, packs, retry, view, names } = useSlate();
  const nav = useNav();
  const errand = errands.find((e) => e.id === id);
  const quest = quests.get(id);
  const lost = !errand && !quest && packs === 'ready';
  const { go } = nav;
  useEffect(() => { if (lost) go('/', { replace: true }); }, [lost, go]);
  if (errand) return <Open key={id} errand={errand} quest={quest} />;
  if (lost) return null;
  return (
    <RpgScreen title={say(T.title)} back={errandHome} party={view} {...(names ? { names } : {})}>
      {packs === 'loading' ? <RpgNotice kind="loading" />
        : packs === 'missing' ? <RpgNotice kind="missing-chapter" detail={say(T.outOfRange)} onRetry={retry} />
          : <div className="flex flex-col items-center gap-3 py-10 text-center"><Giver id={undefined} size={96} /><p className="font-display text-xl">{say(T.rewritten)}</p><Button onClick={() => nav.go('/')}>{say(T.toSlate)}</Button></div>}
    </RpgScreen>
  );
}
const errandHome = '/f/rpg-quests';

function Rope({ errand, quest }: { errand: ErrandDef; quest: QuestDoc | undefined }): ReactNode {
  const { nameOf, step } = useSlate();
  const pace = usePace();
  const at = quest ? currentIndex(errand, quest) : 0;
  const now = at < 0 ? errand.steps.length : at;
  // a step that is done while I look pulls its loop tight
  const before = useRef(now);
  const [tight, setTight] = useState(-1);
  useEffect(() => {
    if (now > before.current) {
      setTight(now - 1);
      rpgSfx.knot();
    }
    before.current = now;
  }, [now]);
  return (
    <ol aria-label={say(T.steps)} className="relative">
      {errand.steps.map((s, i) => {
        const entry = quest?.steps[s.id];
        const done = i < now && quest !== undefined;
        const current = i === now && quest !== undefined && quest.state === 'active';
        const pile = current && quest ? stepProgress(errand, quest, i, step) : null;
        const last = i === errand.steps.length - 1;
        return (
          <li key={s.id} aria-current={current ? 'step' : undefined} data-state={done ? 'done' : current ? 'current' : 'later'} className="flex gap-3">
            <svg viewBox="0 0 32 60" width={32} preserveAspectRatio="xMidYMin slice" aria-hidden="true" className={`shrink-0 self-stretch ${done || current ? 'text-adventure' : 'text-ink-3'}`}>
              {!last && <path d="M16 20V400" stroke="currentColor" strokeWidth={4} strokeDasharray="7 3" strokeLinecap="round" opacity={done ? 0.9 : 0.4} />}
              {done
                ? <g className={tight === i && pace === 'normal' ? 'slate-tight' : undefined}><path d="M16 4c-9 0-9 14 0 14s9-14 0-14z" fill="var(--oh-surface)" stroke="currentColor" strokeWidth={4} /><path d="M7 14c6 5 12 5 18 0" fill="none" stroke="currentColor" strokeWidth={4} strokeLinecap="round" /></g>
                : <path d="M16 20c-7-1-9-9-3-12s10 3 6 7-9 1-8-6" fill="none" stroke="currentColor" strokeWidth={current ? 3.600 : 2.600} strokeLinecap="round" />}
            </svg>
            <div className={`min-w-0 flex-1 ${last ? 'pb-1' : 'pb-5'}`}>
              <p className={`leading-snug wrap-break-word ${current ? 'text-lg font-semibold' : done ? '' : 'text-ink-2'}`}>{s.text}</p>
              {done && entry && <p className="mt-0.5 text-sm font-semibold text-good">{entry.by === 'both' ? say(T.doneTogether) : say(T.doneBy, { name: nameOf(entry.by) })}</p>}
              {pile && pile.n > 1 && <p className="nums mt-0.5 text-sm font-semibold">{say(T.ofN, { have: pile.have, n: pile.n })}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

const GO: Record<Extract<StepAction, { t: 'go' }>['as'], { button: Line; under: Line }> = {
  scene: { button: T.go, under: T.goScene }, untangle: { button: T.goLooking, under: T.goLookingUnder },
  half: { button: T.yourHalf, under: T.yourHalfUnder }, 'fray-half': { button: T.frayHalf, under: T.frayHalfUnder }, mine: { button: T.go, under: T.yourName },
};

function Open({ errand, quest }: { errand: ErrandDef; quest: QuestDoc | undefined }): ReactNode {
  const slate = useSlate();
  const { step, view, names, online, desk, npc, regionName, nameOf, partnerId, meId, index } = slate;
  const nav = useNav();
  const run = useRun(quest?.runId ?? '');
  const items = useItems();
  const { busy, act } = useAct();
  const [paid, setPaid] = useState<GrantReceipt | null>(null);

  const action = stepAction(errand, quest, { ...step, openRunId: run?.status === 'open' ? run.id : null });
  const i = quest ? currentIndex(errand, quest) : 0;
  const giver = npc(errand.giver);
  // the step itself stands right below on the rope, so while it is under way the giver says why
  const speech = quest?.state === 'done' ? closingOf(errand) : quest && i < 0 ? say(T.allSteps) : errand.blurb;

  const open = (kind: NodeKind, defId: Id): void => {
    void act('go', async () => enter(nav, await desk.rpg.openRun({ kind, defId, origin: { questId: errand.id }, returnTo: errandPath(errand.id) }), kind));
  };
  const feedLine = (by: string): string => {
    const set = by === 'both' ? FEED_BOTH : FEED_ONE;
    return sayText(set[hash32(errand.id) % set.length]!, {
      title: errand.title, region: regionName(errand.regionId), a: nameOf(meId), b: partnerId ? nameOf(partnerId) : '',
    });
  };
  const material = (id: Id): string => (names?.material?.(id) ?? id).toLowerCase();

  const main = (label: string, name: string, onClick: () => void, o: { enabled?: boolean; soft?: boolean } = {}): ReactNode => (
    <Button block size="lg" variant={o.soft ? 'secondary' : 'primary'} loading={busy === name} disabled={!online || o.enabled === false || busy !== null} onClick={onClick}>{label}</Button>
  );
  const home = <Button block size="lg" variant="secondary" onClick={() => nav.go('/')}>{say(T.toSlate)}</Button>;
  const foot = (): { under?: string; button: ReactNode } => {
    switch (action.t) {
      case 'begin': return { under: say(T.noHurry), button: main(say(T.sayYes), 'begin', () => { void act('begin', () => beginErrand(desk, errand.id)); }) };
      case 'go': return { under: say(GO[action.as].under), button: main(say(GO[action.as].button), 'go', () => open(action.kind, action.defId)) };
      case 'theirs': return { under: say(T.theirName, { partner: partnerId ? nameOf(partnerId) : say(T.tender) }), button: main(say(T.withFray), 'go', () => open(action.kind, action.defId), { soft: true }) };
      case 'back': return { button: main(say(T.goBackIn), 'go', () => { if (run) enter(nav, run.id, run.kind); }) };
      case 'half-in': return { under: say(T.halfIn), button: home };
      case 'bring': {
        const enough = action.have >= action.n;
        return {
          ...(enough ? {} : { under: say(T.haveOf, { have: action.have, n: action.n }) }),
          button: main(say(T.handOver, { n: action.n, material: material(action.materialId) }), 'bring', () => {
            void act('bring', async () => { if (!await bring(desk, errand, errand.steps[i]!.id)) toast(say(T.notEnough), { key: 'rpg-quests.bring' }); });
          }, { enabled: enough }),
        };
      }
      case 'trail': return { under: say(T.onTrail), button: home };
      case 'closed': return { under: say(T.unpacking), button: home };
      case 'flag': return { button: home };
      case 'hand-in': return {
        button: main(say(T.handIn), 'hand-in', () => {
          void act('hand-in', async () => { const r = await handIn(desk, errand, quest!, feedLine); if (!r.duplicate) setPaid(r); });
        }),
      };
      case 'done': return { button: home };
    }
  };
  const { under, button } = foot();
  const goal = i >= 0 ? errand.steps[i]?.goal : undefined;
  return (
    <RpgScreen
      title={errand.title} subtitle={regionName(errand.regionId)} back={errandHome} regionId={errand.regionId} party={view} {...(names ? { names } : {})} banner={<Banner />}
      {...(paid ? {} : { footer: <div className="flex flex-col gap-2">{under && <p className="text-center text-sm leading-snug text-ink-2">{under}</p>}{button}</div> })}
    >
      {paid ? (
        <RewardSummary bundle={paid} item={(uid) => items.find((x) => x.uid === uid)} forBoth title={errand.title} doneLabel={say(T.lovely)} onDone={() => setPaid(null)} />
      ) : (
        <div className="flex flex-col gap-5 pb-4">
          <div className="relative -mx-4 -mt-4 overflow-hidden px-4 pt-6 pb-4">
            <span className="absolute inset-0 opacity-45" aria-hidden="true"><RegionBackdrop regionId={errand.regionId} variant="camp" /></span>
            <div className="relative flex items-end gap-3">
              <span className="shrink-0"><Giver id={errand.giver} size={96} expression={quest?.state === 'done' ? 'pleased' : 'plain'} /></span>
              <div className="min-w-0 flex-1 rounded-card rounded-bl-sm bg-surface p-3 shadow-card">
                <p className="text-sm font-semibold text-adventure">{giver?.name ?? say(T.giverless)}</p>
                <p className="mt-0.5 leading-snug wrap-break-word" data-testid="speech">{speech}</p>
              </div>
            </div>
          </div>
          {quest?.state === 'done' && (
            <p className="text-center font-semibold text-good">{handedBy(quest, meId) === 'both' ? say(T.doneTogether) : say(T.doneBy, { name: nameOf(handedBy(quest, meId)) })}</p>
          )}
          <Card><Rope errand={errand} quest={quest} /></Card>
          {action.t === 'bring' && goal?.k === 'bring' && index && (
            <p className="flex items-center justify-center gap-2 font-semibold"><MaterialIcon id={goal.materialId} size={32} /><span className="nums">{say(T.ofN, { have: Math.min(action.have, action.n), n: action.n })}</span></p>
          )}
          {action.t === 'hand-in' && (
            <p className="flex flex-wrap items-center justify-center gap-2 font-semibold">
              <span className="rounded-full bg-shell-soft px-3 py-1 text-shell">{say(T.xp, { xp: errand.give.xp ?? 0 })}</span>
              {Object.entries(errand.give.mats ?? {}).map(([m, n]) => <span key={m} className="flex items-center gap-1 rounded-full bg-surface-2 px-3 py-1"><MaterialIcon id={m} size={22} />{n} {material(m)}</span>)}
              {(errand.give.loot?.length || errand.give.items?.length) ? <span className="rounded-full bg-surface-2 px-3 py-1">{say(T.somethingEach)}</span> : null}
            </p>
          )}
        </div>
      )}
    </RpgScreen>
  );
}
