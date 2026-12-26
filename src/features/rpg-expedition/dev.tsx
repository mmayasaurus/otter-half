// Development builds only: a practice chart with every kind of stop on it, and a way to finish a stop without playing it.
// The one place in this module that writes `rpg-save` documents itself. It never ships.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { db, now, useMe } from '@/core/sdk';
import { rewards } from '@/core/services';
import { Button, Card, Screen } from '@/core/ui';
import { defaultLoadout, knownSkillsAt, useContent } from '@/kits/rpg-content';
import type { ContentIndex, ExpeditionMap, Id } from '@/kits/rpg-engine';
import { COLLECTIONS, rpg, useCampaign, useExpedition, useParty, useSteps } from '@/kits/rpg-save';
import type { ExpeditionDoc } from '@/kits/rpg-save';
import { assertDrawable, nodeOf } from './logic/map';
import { useExpeditions, useRuns } from './road';

const EXP = 'x-fx0-0';
const MATS = { 'spare-line': 12, 'tumbled-glass': 9, 'true-word': 2, 'fair-weather-token': 1, 'sturdy-patch': 3, 'now-stamp': 1 };
const SEATS = [
  { name: 'Wren', calling: 'breakwater', fur: 'driftwood-gray', palette: { main: '#777C8E', accent: '#E3E3E6', trim: '#D98A2B' } },
  { name: 'Tansy', calling: 'whipcord', fur: 'sandbar', palette: { main: '#CDAE8C', accent: '#F8EBD3', trim: '#A8472F' } },
] as const;
const MAP: ExpeditionMap = {
  genV: 1, start: ['n01'], finale: 'n81',
  nodes: [
    { id: 'n01', row: 0, lane: 1, kind: 'scene', defId: 'fx0-hello', next: ['n10', 'n12'] },
    { id: 'n10', row: 1, lane: 0, kind: 'untangle', defId: 'fx0-two-threads', next: ['n20', 'n21'], tags: ['waterline'] },
    { id: 'n12', row: 1, lane: 2, kind: 'untangle', defId: 'fx0-sock-and-sulk', next: ['n21', 'n22'], tags: ['dune'] },
    { id: 'n20', row: 2, lane: 0, kind: 'untangle', defId: 'fx0-sock-and-sulk', next: ['n31'], tags: ['waterline'] },
    { id: 'n21', row: 2, lane: 1, kind: 'scene', defId: 'fx0-fork', next: ['n31'], tags: ['boardwalk'] },
    { id: 'n22', row: 2, lane: 2, kind: 'untangle', defId: 'fx0-two-threads', next: ['n31'], tags: ['dune'] },
    { id: 'n31', row: 3, lane: 1, kind: 'cache', defId: 'fx0-cache-crate', next: ['n41'], tags: ['boardwalk'] },
    { id: 'n41', row: 4, lane: 1, kind: 'camp', defId: 'fx0-camp', next: ['n51'], tags: ['boardwalk', 'then:scene:fx0-fork'] },
    { id: 'n51', row: 5, lane: 1, kind: 'trader', defId: 'fx0-trader', next: ['n60', 'n62'], tags: ['boardwalk'] },
    { id: 'n60', row: 6, lane: 0, kind: 'knotty', defId: 'fx0-granny', next: ['n71'], tags: ['waterline'] },
    { id: 'n62', row: 6, lane: 2, kind: 'scene', defId: 'fx0-hello', next: ['n71'], tags: ['dune'] },
    { id: 'n71', row: 7, lane: 1, kind: 'scene', defId: 'fx0-vote', next: ['n81'], tags: ['boardwalk', 'together'] },
    { id: 'n81', row: 8, lane: 1, kind: 'snarl', defId: 'fx0-the-muddle', next: [], tags: ['boardwalk', 'then:tieup:fx0-tie-up'] },
  ],
};
const FIGHTS = new Set(['untangle', 'knotty', 'snarl']);

export default function Dev(): ReactNode {
  const me = useMe();
  const { index } = useContent();
  const { campaign, status } = useCampaign();
  const { me: hero, partner } = useParty();
  const steps = useSteps();
  const exp = useExpedition(EXP);
  const { exps } = useExpeditions();
  const { runs } = useRuns();
  const [note, setNote] = useState('Ready');
  const open = runs.filter((r) => r.status === 'open').sort((a, b) => b.openedAt - a.openedAt)[0];

  const run = (what: string, work: () => Promise<unknown>): void => {
    setNote(`${what} …`);
    work().then(() => setNote(`${what}: done`), (err: unknown) => setNote(`${what}: ${String(err)}`));
  };
  const signUp = async (c: ContentIndex): Promise<void> => {
    const s = SEATS[campaign ? 1 : 0];
    if (!campaign) await rpg.createCampaign();
    if (!hero) {
      const [t1, t2] = (c.all('temperament') as { id: Id }[]).map((x) => x.id);
      await rpg.createHero({
        name: s.name, calling: s.calling, origin: (c.all('origin') as { id: Id }[])[0]!.id, temperaments: [t1!, t2!],
        look: { kin: 'otter', fur: s.fur, face: 'otter-soft', ears: 'otter-round', tail: 'otter-rudder', palette: s.palette },
        traits: { brawn: 1, finesse: 1, wits: 1, heart: 1 }, skillIds: defaultLoadout(c, s.calling, 1), knownSkillIds: knownSkillsAt(c, s.calling, 1),
      });
    }
    await rpg.grant({ mats: MATS }, `dev-exp-${me.id}`, { to: me.id });
    await rewards.grant({ feature: 'rpg-expedition', reason: 'dev', shells: 60, key: `rpg-expedition.dev.${me.id}` });
  };
  const signed = useRef(false);
  useEffect(() => { if (!signed.current && index && status !== 'loading' && !hero) { signed.current = true; run('Sign up', () => signUp(index)); } });

  const unroll = async (): Promise<void> => {
    const faults = assertDrawable(MAP);
    if (faults.length) throw new Error(faults.join('; '));
    const at = now();
    const doc: ExpeditionDoc = {
      v: 1, id: EXP, kind: 'story', chapterId: 'fx0', index: 0, level: 3, map: MAP, at: null, path: [], forkSince: at, openRunId: null, openNodeId: null, paid: [],
      lastRouteWonBy: null, supplies: {}, paws: 3, grit: 0, tether: 0, buffs: [], status: 'active', startedBy: me.id, startedAt: at,
    };
    // one story chart at a time, as in real play
    for (const e of exps) if (e.id !== EXP && e.status === 'active') await db.merge(COLLECTIONS.expeditions, e.id, { status: 'left', openRunId: null, openNodeId: null });
    await db.set(COLLECTIONS.expeditions, EXP, doc);
    await db.merge(COLLECTIONS.campaign, 'main', { chapterId: 'fx0', expeditionId: EXP, phase: 'chapter' });
  };
  const jump = async (row: number): Promise<void> => {
    const path: string[] = [];
    for (let id: string | undefined = MAP.start[0]; id && path.length < row; id = nodeOf(MAP, id)?.next[0]) path.push(id);
    await db.merge(COLLECTIONS.expeditions, EXP, { at: path.at(-1) ?? null, path, openRunId: null, openNodeId: null, forkSince: now(), status: 'active' });
  };
  const finish = async (result: 'cleared' | 'regroup', both: boolean): Promise<void> => {
    if (!open) throw new Error('no run is open');
    const took = both && partner ? [me.id, partner.memberId] : [me.id];
    if (FIGHTS.has(open.kind)) {
      const state = { outcome: result === 'regroup' ? 'regroup' : 'settled', tether: exp?.tether ?? 0, units: [] };
      await db.merge(COLLECTIONS.runs, open.id, { battle: { phase: 'done', real: took, round: 5, state } });
    }
    const loot = result === 'cleared' && FIGHTS.has(open.kind) ? { loot: [{ tableId: 'loot-untangle', level: open.level }] } : {};
    await rpg.finishRun(open.id, { result, bundle: loot, took, yarn: result === 'cleared' && open.kind === 'scene' ? { band: 'setback' } : {} });
  };
  const pass = async (): Promise<void> => {
    if (exp) await db.merge(COLLECTIONS.expeditions, EXP, { forkSince: exp.forkSince - 3 * 3_600_000 });
    if (open?.waitUntil) await db.merge(COLLECTIONS.runs, open.id, { waitUntil: now() });
  };
  const setSteps = (banked: number): Promise<unknown> => db.merge(COLLECTIONS.steps, me.id, { banked });

  return (
    <Screen title="Expedition bench">
      <Card className="flex flex-col gap-3">
        <p role="status">{note}</p>
        <p data-testid="facts">{`Hero: ${hero?.name ?? 'none'} · At: ${exp?.at ?? 'trailhead'} · Open: ${open ? `${open.kind} ${open.defId}` : 'none'} · Tether: ${exp?.tether ?? 0} · Steps: ${steps.banked}`}</p>
        <Button onClick={() => run('Unroll', unroll)} disabled={!hero}>Unroll the practice chart</Button>
        <Button onClick={() => run('Together', () => finish('cleared', true))} disabled={!open}>We both finished it</Button>
        <Button onClick={() => run('With Fray', () => finish('cleared', false))} disabled={!open}>I finished it with Fray</Button>
        <Button onClick={() => run('Regroup', () => finish('regroup', true))} disabled={!open}>Back to the Kettle</Button>
        <Button onClick={() => run('Time', pass)}>Let the wait pass</Button>
        <div className="flex flex-wrap gap-2">{[0, 1, 9].map((n) => <Button key={n} size="sm" variant="secondary" onClick={() => run('Steps', () => setSteps(n))}>{`Steps ${n}`}</Button>)}</div>
        <div className="flex flex-wrap gap-2">{[0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => <Button key={n} size="sm" variant="secondary" onClick={() => run('Jump', () => jump(n))}>{`Row ${n}`}</Button>)}</div>
      </Card>
    </Screen>
  );
}
