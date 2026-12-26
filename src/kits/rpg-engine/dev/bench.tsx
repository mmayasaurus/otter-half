// The rules on two real phones: one untangling with the fixtures, in one shared document. For developers and e2e.play.mjs; no feature
// uses it. It shows every number the engine hands out, which a real screen would not.
import { StrictMode, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { ConflictError, db, OfflineError, useDoc, useSession } from '@/core/sdk';
import type { Json, Member } from '@/core/sdk';
import { Badge, Button, Card, EmptyState, ListRow, ProgressBar, Row, Screen, Section, Stack, UiRoot } from '@/core/ui';
import {
  echoAction, fixtures, foeIntents, legalActions, logLine, previewAction, resolveRound, startBattle, stateHash, type Action, type ActionOption, type ActionPreview,
  type BattleEvent, type BattleState, type EncounterDef, type FoeIntent, type Unit,
} from '../index';

const COLL = 'rpg-engine.bench';
const { index } = fixtures;
/** A copycat and a heap: what the copycat is about to do depends on who touched it last. */
const SCENE: EncounterDef = { id: 'fx-bench', level: 2, foes: ['fx-murmur', 'fx-heap'], band: { settledPct: [0, 100], rounds: [1, 30] } };

type Plans = Record<string, Action>;
/** The state, and what it came from, so that each phone can do the sum again for itself. */
interface Bench { seedKey: string; state: BattleState; events: BattleEvent[]; hash: string; before: BattleState | null; plans: Plans }
interface Seal { round: number; seedKey: string; action: Action }

const json = (x: unknown): Json => JSON.parse(JSON.stringify(x)) as Json;
const nameOf = (names: Record<string, string>, s: BattleState, uid: string): string => {
  const u = s.units.find((x) => x.uid === uid);
  return names[uid] ?? (u ? index.looseEnd(u.defId ?? '').name : uid);
};

async function setOut(rev: number): Promise<void> {
  const seedKey = `bench-${rev}`;
  const state = startBattle(SCENE, { ...fixtures.party, level: 2 }, index, seedKey);
  await db.set(COLL, 'main', json({ seedKey, state, events: [], hash: stateHash(state), before: null, plans: {} }), { ifRev: rev });
}

/** Plays the round and stores it. Whoever is second finds the document changed, and has nothing left to do. */
async function resolve(b: Bench, rev: number, plans: Plans): Promise<void> {
  const out = resolveRound(b.state, plans, index, b.seedKey);
  await db.set(COLL, 'main', json({ seedKey: b.seedKey, state: out.state, events: out.events, hash: stateHash(out.state), before: b.state, plans }), { ifRev: rev });
}
const settle = (work: Promise<void>): void => {
  work.catch((err: unknown) => {
    if (!(err instanceof ConflictError) && !(err instanceof OfflineError)) throw err;
  });
};

function UnitCard({ u, name, intent, target }: { u: Unit; name: string; intent?: FoeIntent | undefined; target?: string }): ReactNode {
  const quiet = u.settled ? 'Settled' : u.away ? 'Wandered off' : u.frazzled ? 'Sitting down' : undefined;
  return (
    <Card padded="sm" variant={quiet ? 'flat' : 'raised'}>
      <Stack gap={2}>
        <Row justify="between">
          <strong className="min-w-0 truncate">{name}</strong>
          {quiet ? <Badge>{quiet}</Badge> : <span className="nums shrink-0 text-sm text-ink-2">{`${u.focus} Focus`}</span>}
        </Row>
        <ProgressBar label={u.side === 'hero' ? 'Poise' : 'Tangle'} value={u.hp} max={u.maxHp} showValue={`${u.hp} of ${u.maxHp}`} tone={u.side === 'hero' ? 'good' : 'adventure'} />
        {u.marks.length > 0 && <Row wrap>{u.marks.map((m) => <Badge key={m.id} tone="accent">{m.id}</Badge>)}</Row>}
        {intent && (
          <p className="text-sm text-ink-2" data-testid={`next-${u.uid}`} data-target={intent.targets.join()}>
            {`Next: ${intent.name}${target ? ` on ${target}` : ''}${intent.amount ? `, ${intent.amount[0]} to ${intent.amount[1]}` : ''}`}
          </p>
        )}
      </Stack>
    </Card>
  );
}

/** What a preview says, in half a line. */
const outlook = (p: ActionPreview): string =>
  [
    ...p.hits.map((h) => `loosens ${h.min} to ${h.max}`), ...p.steadies.map((x) => `steadies ${x.amount}`), ...p.covers.map((x) => `cover ${x.amount}`),
    ...p.marks.map((m) => m.id), ...(p.tetherDelta ? [`Tether ${p.tetherDelta > 0 ? '+' : ''}${p.tetherDelta}`] : []),
  ].slice(0, 3).join(', ');

function Tray({ s, uid, names, onPick }: { s: BattleState; uid: string; names: Record<string, string>; onPick: (a: Action) => void }): ReactNode {
  const open = legalActions(s, uid, index).filter((o) => !o.disabled && o.use !== 'splice');
  const rows = open.flatMap((o: ActionOption) => o.targetChoices.map((targets) => ({ o, action: { use: o.use, targets } as Action })));
  return (
    <Card padded={false}>
      {rows.map(({ o, action }) => (
        <ListRow
          key={o.use + action.targets.join()}
          title={o.name + (o.targetKind === 'foe' ? ` on ${nameOf(names, s, action.targets[0]!)}` : '')}
          subtitle={[o.speed, o.cost ? `${o.cost} Focus` : '', outlook(previewAction(s, uid, action, index))].filter(Boolean).join(' · ')}
          onClick={() => onPick(action)}
        />
      ))}
    </Card>
  );
}

function Untangling({ b, rev, me, members }: { b: Bench; rev: number; me: Member; members: Member[] }): ReactNode {
  const { state: s } = b;
  const names = Object.fromEntries(members.map((m, i) => [i ? 'b' : 'a', m.name]));
  const mine = members[0]?.id === me.id ? 'a' : 'b';
  const theirs = mine === 'a' ? 'b' : 'a';
  const seals = { [mine]: useDoc<Seal>(COLL, `seal-${mine}`).data, [theirs]: useDoc<Seal>(COLL, `seal-${theirs}`).data };
  const sealOf = (uid: string): Action | undefined => (seals[uid]?.round === s.round && seals[uid]?.seedKey === b.seedKey ? seals[uid]?.action : undefined);
  const [a1, b1] = [sealOf('a'), sealOf('b')];
  const row = useMemo(() => foeIntents(s, index, b.seedKey, 1)[0] ?? [], [s, b.seedKey]);
  // This phone's own sum, next to the one that was stored.
  const own = useMemo(() => (b.before ? stateHash(resolveRound(b.before, b.plans, index, b.seedKey).state) : stateHash(s)), [b, s]);

  useEffect(() => {
    if (a1 && b1 && !s.outcome) settle(resolve(b, rev, { a: a1, b: b1 }));
  }, [a1, b1, b, rev, s.outcome]);

  const sealed = sealOf(mine);
  const fray = (): void => {
    if (!sealed) return;
    const echo = echoAction(s, theirs, fixtures.orders, index, b.seedKey, { partnerAction: sealed }).action;
    settle(resolve(b, rev, { [mine]: sealed, [theirs]: echo }));
  };
  return (
    <>
      <Row justify="between" wrap>
        <Badge tone="adventure"><span data-testid="round">{`Round ${s.round}`}</span></Badge>
        <span className="nums text-sm text-ink-2" data-testid="hash" data-same={own === b.hash}>{`${own === b.hash ? 'both phones agree' : 'different sums'} · ${b.hash}`}</span>
      </Row>
      <Section title="In a tangle">
        <Stack gap={2}>
          {s.units.filter((u) => u.side === 'foe').map((u) => {
            const intent = row.find((i) => i.uid === u.uid);
            return <UnitCard key={u.uid} u={u} name={nameOf(names, s, u.uid)} intent={intent} target={intent?.targets.map((t) => nameOf(names, s, t)).join(' and ') ?? ''} />;
          })}
        </Stack>
      </Section>
      <Section title="The two of you">
        <div className="grid grid-cols-2 gap-2">
          {s.units.filter((u) => u.side === 'hero').map((u) => <UnitCard key={u.uid} u={u} name={nameOf(names, s, u.uid)} />)}
        </div>
      </Section>
      {s.outcome
        ? <Button block className="mt-6" onClick={() => settle(setOut(rev))}>Start another</Button>
        : (
          <Section title={sealed ? 'Sealed' : 'Your move'}>
            {sealed ? (
              <Stack gap={2}>
                <p className="text-ink-2">{`${names[theirs] ?? 'Your partner'} can seal whenever suits. Fray can hold the other end meanwhile.`}</p>
                <Button variant="secondary" block onClick={fray}>Let Fray hold the other end</Button>
              </Stack>
            ) : <Tray s={s} uid={mine} names={names} onPick={(action) => void db.set(COLL, `seal-${mine}`, json({ round: s.round, seedKey: b.seedKey, action }))} />}
          </Section>
        )}
      {b.events.length > 0 && (
        <Section title="What happened">
          <Card padded="sm">
            <ol aria-label="What happened" className="list-none space-y-1 text-sm" data-events={JSON.stringify(b.events)}>
              {b.events.map((e, i) => <li key={i}>{logLine(e, s, index, names)}</li>)}
            </ol>
          </Card>
        </Section>
      )}
    </>
  );
}

function App(): ReactNode {
  const { me, space } = useSession();
  const { doc, loading } = useDoc<Bench>(COLL, 'main');
  if (!me || !space || loading) return null;
  return (
    <Screen title="Rules bench" subtitle="Two phones, one tangle" back={false} tone="adventure">
      {doc
        ? <Untangling b={doc.data} rev={doc.rev} me={me} members={space.members} />
        : <EmptyState icon="🧶" title="Nothing in a twist" body="Start one on either phone. The other sees it too." action={<Button onClick={() => settle(setOut(0))}>Start an untangling</Button>} />}
    </Screen>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><UiRoot /><App /></StrictMode>);
