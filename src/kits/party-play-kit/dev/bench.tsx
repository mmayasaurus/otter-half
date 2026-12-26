// The two-phone bench: the kit's hooks and actions behind plain buttons, against the real sync engine. Development
// only; the app never loads it. Driven by ../e2e.play.mjs and, before pairing, ./alone.play.mjs. ?s=<id> opens a session.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import { createRoot } from 'react-dom/client';
import { db, session as signedIn, useConnection, useSession as useSignedIn } from '@/core/sdk';
import { useInbox } from '@/core/services';
import { Badge, Button, Card, EmptyState, Screen, Section, UiRoot } from '@/core/ui';
import {
  createSession, ensureHandoffSession, finishPlay, PartyError, PartyProviders, useFinishReceipt, useHandoffResult, useKeepsakes, useModuleSessions,
  usePartnerState, usePartyStats, usePartyWaiting, useSealedAll, useSealedStep, useSession,
} from '..';
import type { NewSession, PartySession, RevealPolicy, SealedStep } from '..';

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
  return <pre data-facts={name} className="whitespace-pre-wrap break-words rounded-card bg-surface-2 p-3 text-xs leading-relaxed text-ink-2">{JSON.stringify(value)}</pre>;
}

type Seal = SealedStep<string, string>['seal'];
type Seals = RefObject<Map<number, Seal>>;

function StepBadge({ s }: { s: SealedStep<string, string> }): ReactNode {
  if (s.revealed) return <Badge tone="good">{s.watched ? 'Watched' : 'Popped'}</Badge>;
  if (s.mine) return <Badge tone="shell">{s.delivery === 'queued' ? 'Sealed, sending later' : 'Sealed'}</Badge>;
  return <Badge>Open</Badge>;
}

function Step({ id, step, who, seals }: { id: string; step: number; who: string; seals: Seals }): ReactNode {
  const s = useSealedStep<string, string>(id, step);
  const partner = usePartnerState(id, step);
  const [said, attempt] = useAttempt();
  const { seal } = s;
  useEffect(() => { seals.current.set(step, seal); }, [seals, step, seal]);
  return (
    <Card>
      <div data-step={step} className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg">Card {step + 1}</h2>
          <StepBadge s={s} />
        </div>
        <Facts name="step" value={{
          mine: s.mine?.answer, partner: s.partner?.answer, partnerSealed: s.partnerSealed, revealed: s.revealed, watched: s.watched,
          delivery: s.delivery, canUnseal: s.canUnseal, them: partner.state, said,
        }} />
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => attempt(() => s.seal(`${who}${step}`))}>Seal</Button>
          <Button variant="secondary" onClick={() => attempt(s.unseal)}>Take back</Button>
          <Button variant="secondary" onClick={() => attempt(s.markWatched)}>Watched</Button>
          <Button variant="ghost" onClick={partner.touch}>Think</Button>
        </div>
      </div>
    </Card>
  );
}

function Round({ id, me, partner, who }: { id: string; me: string; partner: string | null; who: string }): ReactNode {
  const view = useSession(id);
  const all = useSealedAll<string>(id);
  const receipt = useFinishReceipt(id);
  const handed = useHandoffResult(LAUNCH.playlistId, LAUNCH.stepIndex);
  const [said, attempt] = useAttempt();
  const { session } = view;
  const seals: Seals = useRef(new Map<number, Seal>());
  return (
    <Section title="Round">
      <div className="flex flex-col gap-3">
      <Facts name="round" value={{
        status: view.status, state: session?.status, cursor: view.cursor, mine: all.mine.map((e) => e.answer), partner: all.partner.map((e) => e.answer),
        steps: session?.steps, receipt, handed: handed?.summaryLine, said,
      }} />
      {session?.steps.map((_, i) => <Step key={i} id={id} step={i} who={who} seals={seals} />)}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => attempt(() => Promise.all([...seals.current.values()].map((seal) => seal(null))))}>Wrap up</Button>
        <Button variant="secondary" onClick={() => attempt(() => view.markWatched())}>Watched all</Button>
        <Button variant="secondary" onClick={() => attempt(view.withdraw)}>Withdraw</Button>
        <Button onClick={() => attempt(() => finishPlay(session!, {
          tier: 'standard', outcome: { kind: 'shared' }, participants: partner ? [me, partner] : [me], stats: { rounds: 1 }, summaryLine: 'Benched',
          keepsake: { moduleId: MODULE, kind: 'card', title: 'A round on the bench', by: [me], preview: { glyph: '🫧' }, link: `/f/${MODULE}` },
        }))}>Finish</Button>
      </div>
      </div>
    </Section>
  );
}

function Lobby({ me, partner, who }: { me: string; partner: string | null; who: string }): ReactNode {
  const lists = useModuleSessions(MODULE);
  const waiting = usePartyWaiting();
  const stats = usePartyStats(MODULE);
  const domain = usePartyStats('_party');
  const shelf = useKeepsakes();
  const { items } = useInbox();
  const { online, pendingWrites } = useConnection();
  const [id, open] = useState(() => new URLSearchParams(location.search).get('s'));
  const [said, attempt] = useAttempt();
  const start = (make: () => Promise<PartySession<object, string>>) => attempt(async () => open((await make()).id));
  const ids = (list: PartySession[]): string[] => list.map((s) => s.id);
  return (
    <Screen title="Play Kit bench" subtitle={partner ? 'Two phones, one round' : 'Alone for now, and that works too'}>
      <div className="flex flex-col gap-3">
        <Facts name="lobby" value={{
          forMe: ids(lists.forMe), mineWaiting: ids(lists.mineWaiting), toReveal: ids(lists.toReveal), recent: ids(lists.recent), banked: lists.banked,
          canBank: lists.canBank, waiting: waiting.total, rounds: stats.max.rounds ?? 0, online, pendingWrites, id, said,
          shelf: shelf.length, shelfCount: domain.sum.keepsakes ?? 0, notices: items.filter((n) => n.key?.startsWith('party:')).map((n) => n.title),
        }} />
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => start(() => createSession(deal('per-step', 3)))}>New by step</Button>
          <Button onClick={() => start(() => createSession(deal('per-session', 2)))}>New as one</Button>
          <Button onClick={() => start(() => ensureHandoffSession(LAUNCH, async () => ({ ...deal('per-step', 1), pace: 'live', steps: [`dealt by ${me}`] })))}>Stage</Button>
          {waiting.sessions.map((s) => (
            <Button key={s.id} variant="secondary" onClick={() => open(s.id)}>Open {s.id}</Button>
          ))}
        </div>
        {!id && <EmptyState compact icon="🫧" title="Nothing on the bench" body="Start a round above, or open one that is waiting." />}
        {id && <Round key={id} id={id} me={me} partner={partner} who={who} />}
      </div>
    </Screen>
  );
}

function Bench(): ReactNode {
  const { status, me, partner } = useSignedIn();
  if (status !== 'ready' || !me) return <p className="p-6">{status === 'loading' ? 'Opening the bench…' : 'Open this page signed in.'}</p>;
  return <PartyProviders moduleId={MODULE}><Lobby me={me.id} partner={partner?.id ?? null} who={me.name[0]!.toLowerCase()} /></PartyProviders>;
}

createRoot(document.getElementById('root')!).render(<><Bench /><UiRoot /></>);
