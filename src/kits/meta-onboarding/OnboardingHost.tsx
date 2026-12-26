// Mounted once above every screen while signed in. Asks "Is this your person?", finishes what a lost connection
// cut short, writes down planks, and introduces Bond the first time it grows. It never draws a page.
import { useEffect, useState, type ReactElement } from 'react';
import { X } from 'lucide-react';
import { IconButton } from '@/core/ui';
import { ConceptLine, useConceptIntro } from './concepts';
import { COLL, PREFS, type CrateOpenDoc } from './docs';
import { useBasketDocs, useCrew, useEnvPref, useJourneyDoc, useMine, usePlanksDocs } from './hooks';
import { askMe } from './logic/pairing';
import type { PlankFacts } from './logic/planks';
import { latchPlanks } from './ops/journey';
import { ensureJourney, finishJoin, retryConfirm } from './ops/pairing';
import { continueRestart } from './ops/restart';
import { settle } from './ops/settle';
import { quietly } from './ops/store';
import { useEnv } from './ports';
import { ConfirmSheet } from './screens/ConfirmSheet';
import { useSlots } from './slots';
import { t } from './strings';

/** Live games keep the screen to themselves; the question waits for the next page. */
const BUSY = /^\/f\/(arcade|table|party|word|rpg)-/;
export const isBusyPath = (path: string): boolean => BUSY.test(path);

function useDuties(): void {
  const env = useEnv();
  const crew = useCrew();
  const { grantItem } = useSlots();
  const online = env.hooks.useOnline();
  const push = env.hooks.usePush();
  const paw = env.hooks.usePaw();
  const key = env.hooks.useRaftKey();
  const touches = env.hooks.useTouchesSent();
  const { mine, loading } = useMine();
  const { journey, loading: reading } = useJourneyDoc();
  const crates = env.docs.use<CrateOpenDoc>(COLL.crates);
  const basket = useBasketDocs(crew?.raft.firstAboard);
  const planks = usePlanksDocs(crew?.raft);
  const [resumed, setResumed] = useState(0);
  useEffect(() => {
    const onChange = () => { if (document.visibilityState === 'visible') setResumed((n) => n + 1); };
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);

  const raft = crew?.raft;
  const ready = Boolean(raft) && !loading && !reading && !planks.loading;
  const members = raft?.members.length ?? 0;

  useEffect(() => {
    if (!ready || !raft || !online) return;
    void quietly('unfinished steps', async () => {
      await continueRestart(env);
      await ensureJourney(env, raft);
      await finishJoin(env);
      await retryConfirm(env);
    });
    // Only when the Raft, its crew or the connection changes, not on every document.
  }, [ready, raft?.id, members, raft?.launched, online, env]); // eslint-disable-line react-hooks/exhaustive-deps

  const facts: PlankFacts = {
    standalone: env.device.standalone(),
    hasOtter: Boolean(crew?.me.otter),
    push: push === 'loading' ? undefined : push === null ? null : push.state(),
    nudgesAnswered: mine.nudgesAnswered === true,
    touched: paw.mine || paw.everMine || touches > 0,
    keyAvailable: key.available,
    keySaved: key.mine,
  };
  const stamp = JSON.stringify([facts, planks.mine, planks.theirs, members]);
  useEffect(() => {
    if (!ready) return;
    void quietly('planks', () => latchPlanks(env, facts, grantItem));
  }, [ready, stamp, resumed, env, grantItem]); // eslint-disable-line react-hooks/exhaustive-deps

  const settled = ready && !crates.loading && !basket.loading;
  useEffect(() => {
    if (settled && online) void settle(env, grantItem);
  }, [settled, online, members, crates.docs, basket.docs, journey, mine, planks.mine, resumed, env, grantItem]);

  const [persisted, setPersisted] = useEnvPref<boolean>(PREFS.persisted, false);
  useEffect(() => {
    if (!raft || persisted) return;
    env.device.persistStorage();
    setPersisted(true);
  }, [raft, persisted, setPersisted, env]);
}

/** A small card at the bottom of home for one visit, the first time Bond has grown. */
function BondCard(): ReactElement | null {
  const env = useEnv();
  const level = env.hooks.useBondLevel();
  const { due, done } = useConceptIntro('bond');
  const [shown, setShown] = useState(false);
  if (due && level > 1 && !shown) setShown(true);
  if (!shown) return null;
  return (
    <div className="fixed inset-x-3 z-[var(--oh-z-float)] mx-auto max-w-[26rem]" style={{ bottom: 'calc(5.75rem + env(safe-area-inset-bottom))' }}>
      <div className="flex items-center gap-3 rounded-card bg-surface p-3 pl-5 shadow-pop" data-bond-card>
        <div className="min-w-0 flex-1 text-left [&_p]:text-left">
          <p className="font-display text-lg text-ink">{t('concept.bond.title', { n: level })}</p>
          <ConceptLine concept="bond" />
        </div>
        <IconButton icon={X} label="Close" onClick={() => { done(); setShown(false); }} />
      </div>
    </div>
  );
}

export function OnboardingHost(): ReactElement | null {
  const env = useEnv();
  const crew = useCrew();
  const { path } = env.nav.useLocation();
  useDuties();
  const due = askMe(crew?.raft);
  const partner = crew?.partner?.id;
  // Swiped away: the question is back the next time the app opens.
  const [later, setLater] = useState<string | null>(null);
  const [answered, setAnswered] = useState(false);
  const calm = !isBusyPath(path) && path !== '/welcome/confirm';
  const ask = due && partner !== undefined && later !== partner;
  const open = calm && (ask || answered);
  const [mounted, setMounted] = useState(false);
  if (open && !mounted) setMounted(true);
  if (!crew) return null;
  return (
    <>
      {mounted && <ConfirmSheet open={open} onClose={() => { setLater(partner ?? null); setAnswered(false); }} onAnswered={() => setAnswered(true)} />}
      {path === '/' && !open && <BondCard />}
    </>
  );
}
