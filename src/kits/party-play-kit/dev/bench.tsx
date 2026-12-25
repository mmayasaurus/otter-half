// The two-phone bench: the kit's hooks and actions behind plain buttons, against the real sync engine. Development
// only; the app never loads it. Driven by ../e2e.play.mjs. ?s=<id> opens a session.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { db, session as signedIn, useConnection, useSession as useSignedIn } from '@/core/sdk';
import { Button, Card, Screen, UiRoot } from '@/core/ui';
import {
  createSession, ensureHandoffSession, finishPlay, PartyError, PartyProviders, useFinishReceipt, useHandoffResult, useModuleSessions,
  usePartnerState, usePartyStats, usePartyWaiting, useSealedAll, useSealedStep, useSession,
} from '..';
import type { NewSession, PartySession, RevealPolicy } from '..';

/** For the scenario: this page's own SDK, to look behind the hooks. */
Object.assign(window, { bench: { db, signedIn } });

const MODULE = 'party-rather';
const LAUNCH = { playlistId: 'bench', stepIndex: 0, returnTo: '/f/party-date-night' };
const deal = (reveal: RevealPolicy, n: number): NewSession<object, string> => ({
  moduleId: MODULE, mode: 'bench', pace: 'async', reveal, config: {}, steps: Array.from({ length: n }, (_, i) => `Card ${i + 1}`),
});

function useAttempt(): [string, (work: () => Promise<unknown>) => void] {
  const [said, say] = useState('ready');
  return [said, (work) => {
    say('working');
    work().then(() => say('ok'), (err: unknown) => {
      if (!(err instanceof PartyError)) throw err;
      say(err.code);
    });
  }];
}

function Facts({ name, value }: { name: string; value: unknown }): ReactNode {
  return <pre data-facts={name} className="whitespace-pre-wrap break-words text-sm text-ink-2">{JSON.stringify(value)}</pre>;
}

function Step({ id, step, who }: { id: string; step: number; who: string }): ReactNode {
  const s = useSealedStep<string, string>(id, step);
  const partner = usePartnerState(id, step);
  const [said, attempt] = useAttempt();
  return (
    <Card>
      <div data-step={step} className="flex flex-col gap-2">
        <h2>Card {step + 1}</h2>
        <Facts name="step" value={{
          mine: s.mine?.answer, partner: s.partner?.answer, partnerSealed: s.partnerSealed, revealed: s.revealed, watched: s.watched,
          delivery: s.delivery, canUnseal: s.canUnseal, them: partner.state, said,
        }} />
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => attempt(() => s.seal(`${who}${step}`))}>Seal</Button>
          <Button size="sm" variant="secondary" onClick={() => attempt(s.unseal)}>Take back</Button>
          <Button size="sm" variant="secondary" onClick={() => attempt(s.markWatched)}>Watched</Button>
          <Button size="sm" variant="ghost" onClick={partner.touch}>Think</Button>
        </div>
      </div>
    </Card>
  );
}

function Round({ id, me, partner, who }: { id: string; me: string; partner: string; who: string }): ReactNode {
  const view = useSession(id);
  const all = useSealedAll<string>(id);
  const receipt = useFinishReceipt(id);
  const handed = useHandoffResult(LAUNCH.playlistId, LAUNCH.stepIndex);
  const [said, attempt] = useAttempt();
  const { session } = view;
  return (
    <section className="flex flex-col gap-3">
      <Facts name="round" value={{
        status: view.status, state: session?.status, cursor: view.cursor, mine: all.mine.map((e) => e.answer), partner: all.partner.map((e) => e.answer),
        steps: session?.steps, receipt, handed: handed?.summaryLine, said,
      }} />
      {session?.steps.map((_, i) => <Step key={i} id={id} step={i} who={who} />)}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={() => attempt(() => view.markWatched())}>Watched all</Button>
        <Button size="sm" variant="secondary" onClick={() => attempt(view.withdraw)}>Withdraw</Button>
        <Button size="sm" onClick={() => attempt(() => finishPlay(session!, {
          tier: 'standard', outcome: { kind: 'shared' }, participants: [me, partner], stats: { rounds: 1 }, summaryLine: 'Benched',
        }))}>Finish</Button>
      </div>
    </section>
  );
}

function Lobby({ me, partner, who }: { me: string; partner: string; who: string }): ReactNode {
  const lists = useModuleSessions(MODULE);
  const waiting = usePartyWaiting();
  const stats = usePartyStats(MODULE);
  const { online, pendingWrites } = useConnection();
  const [id, open] = useState(() => new URLSearchParams(location.search).get('s'));
  const [said, attempt] = useAttempt();
  const start = (make: () => Promise<PartySession<object, string>>) => attempt(async () => open((await make()).id));
  const ids = (list: PartySession[]): string[] => list.map((s) => s.id);
  return (
    <Screen title="Play Kit bench">
      <div className="flex flex-col gap-3 p-4">
        <Facts name="lobby" value={{
          forMe: ids(lists.forMe), mineWaiting: ids(lists.mineWaiting), toReveal: ids(lists.toReveal), recent: ids(lists.recent), banked: lists.banked,
          canBank: lists.canBank, waiting: waiting.total, rounds: stats.max.rounds ?? 0, online, pendingWrites, id, said,
        }} />
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => start(() => createSession(deal('per-step', 3)))}>New by step</Button>
          <Button size="sm" onClick={() => start(() => createSession(deal('per-session', 2)))}>New as one</Button>
          <Button size="sm" onClick={() => start(() => ensureHandoffSession(LAUNCH, async () => ({ ...deal('per-step', 1), pace: 'live', steps: [`dealt by ${me}`] })))}>Stage</Button>
          {waiting.sessions.map((s) => (
            <Button key={s.id} size="sm" variant="secondary" onClick={() => open(s.id)}>Open {s.id}</Button>
          ))}
        </div>
        {id && <Round key={id} id={id} me={me} partner={partner} who={who} />}
      </div>
    </Screen>
  );
}

function Bench(): ReactNode {
  const { status, me, partner } = useSignedIn();
  if (status !== 'ready' || !me || !partner) return <p className="p-6">{status === 'loading' ? 'Opening the bench…' : 'Open this page signed in, as a pair.'}</p>;
  return <PartyProviders moduleId={MODULE}><Lobby me={me.id} partner={partner.id} who={me.name[0]!.toLowerCase()} /></PartyProviders>;
}

createRoot(document.getElementById('root')!).render(<><Bench /><UiRoot /></>);
