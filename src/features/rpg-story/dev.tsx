// Development builds only: opens any scene, alone or on a small walk with pips. The one place in this module that writes
// `rpg-save` documents itself. It never ships.
import { useEffect, useRef, useState } from 'react';
import type { JSX } from 'react';
import { go } from '@/core/nav';
import { db, now, useCollection, useMe } from '@/core/sdk';
import { Button, Card, Screen, Switch, TextField } from '@/core/ui';
import { defaultLoadout, knownSkillsAt, useContent } from '@/kits/rpg-content';
import type { ContentIndex, ExpeditionMap, Id } from '@/kits/rpg-engine';
import { COLLECTIONS, rpg, useCampaign, useExpedition, useParty } from '@/kits/rpg-save';
import type { ExpeditionDoc, RunDoc } from '@/kits/rpg-save';
import { deaf } from './live';

const WALK = 'x-fx0-9';
const HOME = '/f/rpg-story/dev';
const SEATS = [
  { name: 'Wren', calling: 'breakwater', fur: 'driftwood-gray', palette: { main: '#777C8E', accent: '#E3E3E6', trim: '#D98A2B' } },
  { name: 'Tansy', calling: 'whipcord', fur: 'sandbar', palette: { main: '#CDAE8C', accent: '#F8EBD3', trim: '#A8472F' } },
] as const;
const STOPS = ['fx0-fork', 'fx0-vote', 'fx0-vote', 'fx0-fork', 'fx0-hello'];
const MAP: ExpeditionMap = {
  genV: 1, start: ['s0'], finale: `s${STOPS.length - 1}`,
  nodes: STOPS.map((defId, i) => ({
    id: `s${i}`, row: i, lane: 1, kind: 'scene' as const, defId, next: i + 1 < STOPS.length ? [`s${i + 1}`] : [], tags: defId === 'fx0-vote' ? ['boardwalk', 'together'] : ['boardwalk'],
  })),
};
const FREE = ['fx0-hello', 'fx0-fork', 'fx0-vote', 'fx0-tie-up'];

export default function Bench(): JSX.Element {
  const me = useMe();
  const { index } = useContent(['fx0']);
  const { campaign, status } = useCampaign();
  const { me: hero, partner } = useParty();
  const walk = useExpedition(WALK);
  const { docs } = useCollection<RunDoc>(COLLECTIONS.runs);
  const [note, setNote] = useState('Ready');
  const [scene, setScene] = useState('ch1-a0');
  const [quiet, setQuiet] = useState(deaf.on);
  const runs = docs.map((d) => d.data).sort((a, b) => b.openedAt - a.openedAt);
  const newest = runs.find((r) => r.status === 'open');

  const run = (what: string, work: () => Promise<unknown>): void => {
    setNote(`${what} …`);
    work().then(() => setNote(`${what}: done`), (err: unknown) => setNote(`${what}: ${String(err)}`));
  };
  const signUp = async (c: ContentIndex): Promise<void> => {
    const s = SEATS[campaign ? 1 : 0];
    if (!campaign) await rpg.createCampaign();
    const [t1, t2] = (c.all('temperament') as { id: Id }[]).map((x) => x.id);
    await rpg.createHero({
      name: s.name, calling: s.calling, origin: (c.all('origin') as { id: Id }[])[0]!.id, temperaments: [t1!, t2!],
      look: { kin: 'otter', fur: s.fur, face: 'otter-soft', ears: 'otter-round', tail: 'otter-rudder', palette: s.palette },
      traits: { brawn: 1, finesse: 1, wits: 1, heart: 1 }, skillIds: defaultLoadout(c, s.calling, 1), knownSkillIds: knownSkillsAt(c, s.calling, 1),
    });
    await db.merge(COLLECTIONS.campaign, 'main', { chapterId: 'fx0' });
  };
  const signed = useRef(false);
  useEffect(() => { if (!signed.current && index && status !== 'loading' && !hero) { signed.current = true; run('Sign up', () => signUp(index)); } });

  const setOut = async (): Promise<void> => {
    const at = now();
    const doc: ExpeditionDoc = {
      v: 1, id: WALK, kind: 'story', chapterId: 'fx0', index: 0, level: 3, map: MAP, at: null, path: [], forkSince: at, openRunId: null, openNodeId: null, paid: [],
      lastRouteWonBy: null, supplies: {}, paws: 3, grit: 0, tether: 0, buffs: [], status: 'active', startedBy: me.id, startedAt: at,
    };
    await db.set(COLLECTIONS.expeditions, WALK, doc);
    await db.merge(COLLECTIONS.campaign, 'main', { chapterId: 'fx0', expeditionId: WALK, phase: 'chapter' });
    await db.merge(COLLECTIONS.steps, me.id, { banked: 9 });
  };
  const walkOn = async (): Promise<void> => {
    const at = walk?.at ? MAP.nodes.findIndex((n) => n.id === walk.at) + 1 : 0;
    const r = await rpg.openNode(WALK, MAP.nodes[at]!.id);
    if (!('runId' in r) || !r.runId) throw new Error(JSON.stringify(r));
    await db.merge(COLLECTIONS.runs, r.runId, { returnTo: HOME });
    go(`/f/rpg-story/r/${r.runId}`);
  };
  const free = async (defId: string): Promise<void> => {
    const tieup = /tie-?up$/.test(defId);
    const chapterId = defId.split('-')[0]!;
    if (tieup) await db.merge(COLLECTIONS.campaign, 'main', { chapterId, phase: 'chapter' });
    const id = await rpg.openRun({ kind: tieup ? 'tieup' : 'scene', defId, origin: { free: true }, returnTo: HOME, together: tieup || defId === 'fx0-vote' });
    go(`/f/rpg-story/r/${id}`);
  };
  const pass = async (): Promise<void> => { if (newest) await db.merge(COLLECTIONS.runs, newest.id, { waitUntil: now() - 1000 }); };

  return (
    <Screen title="Scene bench">
      <div className="flex flex-col gap-3 pb-6">
        <p role="status" data-testid="note">{note}</p>
        <p data-testid="facts">{`Tender: ${hero?.name ?? 'none'} · With: ${partner?.name ?? 'nobody'} · Tied: ${campaign?.linesTied.length ?? 0} · Walk: ${walk ? `${walk.at ?? 'start'} paws ${walk.paws} grit ${walk.grit} tether ${walk.tether}` : 'none'} · Sway: ${campaign?.swayHeldBy ? (campaign.swayHeldBy === me.id ? 'mine' : 'theirs') : 'nobody'}`}</p>
        <Card className="flex flex-col gap-2">
          <Button disabled={!hero} onClick={() => run('Set out', setOut)}>Set out on the walk</Button>
          <Button disabled={!hero || !walk} onClick={() => run('Walk on', walkOn)}>Walk on</Button>
        </Card>
        <Card className="flex flex-col gap-2">
          {FREE.map((id) => <Button key={id} variant="secondary" disabled={!hero || !index} onClick={() => run(id, () => free(id))}>{`Open ${id}`}</Button>)}
          <TextField label="Any scene" value={scene} onChange={setScene} />
          <Button variant="secondary" disabled={!hero} onClick={() => run(scene, () => free(scene.trim()))}>Open it</Button>
        </Card>
        <Card className="flex flex-col gap-2">
          <Button variant="secondary" disabled={!newest} onClick={() => run('Wait', pass)}>Let the wait pass</Button>
          <Switch label="Drop channel messages" value={quiet} onChange={(on) => { deaf.on = on; setQuiet(on); }} />
        </Card>
        <div className="flex flex-col gap-2" data-testid="runs">
          {runs.map((r) => (
            <button key={r.id} type="button" className="min-h-11 rounded-control bg-surface-2 px-3 text-left font-semibold" data-run={r.id} onClick={() => go(`/f/rpg-story/r/${r.id}`)}>{`${r.defId} · ${r.status}`}</button>
          ))}
        </div>
      </div>
    </Screen>
  );
}
