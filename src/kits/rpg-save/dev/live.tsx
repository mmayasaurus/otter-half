// A signed-in bench for the two-phone scenario: the real kit on the real data layer, everything as plain text and buttons.
import { StrictMode, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { useSession } from '@/core/sdk';
import { useInbox } from '@/core/services';
import { Button, Card, Screen, Section, Stack, TextField, UiRoot } from '@/core/ui';
import type { Action, CallingId, Id } from '@/kits/rpg-engine';
import { defaultLoadout, knownSkillsAt, useContent } from '@/kits/rpg-content';
import {
  RpgGate, RpgError, rpg, rpgErrorLine, rpgMoments, useBattleDriver, useCampaign, useExpedition, useItems, useParty, useReachable, useReceipts, useRun,
  useSealedPair, useSteps, useTogetherGate, useYarn,
} from '../index';
import { theKit } from '../instance';
import { STRINGS } from '../strings';

declare global {
  interface Window { rpgSave?: ReturnType<typeof theKit> }
}

const say = (work: Promise<unknown>): void => {
  document.title = 'working';
  work.then((r) => { document.title = `done ${JSON.stringify(r) ?? ''}`; }, (err: unknown) => { document.title = `refused ${err instanceof RpgError ? rpgErrorLine(err.reason) : String(err)}`; });
};

function HeroMaker(): ReactNode {
  const { index } = useContent();
  const [name, setName] = useState('');
  const make = (calling: CallingId): void => {
    if (!index) return;
    const [t1, t2] = (index.all('temperament') as { id: Id }[]).map((x) => x.id);
    say(rpg.createHero({
      name, calling, origin: (index.all('origin') as { id: Id }[])[0]!.id, temperaments: [t1!, t2!],
      look: { kin: 'otter', fur: 'driftwood-gray', face: 'otter-soft', ears: 'otter-round', tail: 'otter-rudder', palette: { main: '#777C8E', accent: '#E3E3E6', trim: '#D98A2B' } },
      traits: { brawn: 1, finesse: 1, wits: 1, heart: 1 }, skillIds: defaultLoadout(index, calling, 1), knownSkillIds: knownSkillsAt(index, calling, 1),
    }));
  };
  return (
    <Card>
      <Stack gap={3}>
        <TextField label="Tender name" value={name} onChange={setName} />
        <Button disabled={!index || !name} onClick={() => make('breakwater')}>Sign as Breakwater</Button>
        <Button disabled={!index || !name} onClick={() => make('whipcord')}>Sign as Whipcord</Button>
      </Stack>
    </Card>
  );
}

const PLAN: Action[] = [{ use: 'basic', targets: [] }, { use: 'basic', targets: [] }, { use: 'basic', targets: [] }];

function Fight({ runId }: { runId: string }): ReactNode {
  const d = useBattleDriver(runId);
  const { battle } = d.run ?? {};
  return (
    <Stack gap={2}>
      <p data-testid="round">{`round ${battle?.round ?? 0}`}</p>
      <p data-testid="fight">{`${d.status} ${d.tempo} ${d.plan.status}`}</p>
      <p data-testid="hash" className="break-all text-xs">{JSON.stringify(battle?.state.units.map((u) => [u.uid, u.settled ?? false, u.hp ?? null]) ?? [])}</p>
      <p data-testid="real">{(battle?.real ?? []).length}</p>
      <Button disabled={d.status !== 'plan' || d.plan.mine?.locked} onClick={() => say(d.plan.lock({ actions: PLAN.slice(0, d.maxActions) }))}>Seal a plan</Button>
      <Button disabled={!d.canFray} onClick={() => say(d.continueWithFray())}>Let Fray hold the other end</Button>
    </Stack>
  );
}

function Moment({ runId }: { runId: string }): ReactNode {
  const run = useRun(runId);
  const gate = useTogetherGate(runId);
  const { me, partner, partnerHere } = useParty();
  if (!run) return null;
  const fight = ['untangle', 'knotty', 'snarl'].includes(run.kind);
  return (
    <Card>
      <Stack gap={2}>
        <p data-testid="moment">{`${run.kind} ${gate.state}`}</p>
        {fight && gate.state !== 'waiting' && <Fight runId={runId} />}
        <Button
          disabled={fight && run.battle?.phase !== 'done'}
          onClick={() => say(rpg.finishRun(runId, { result: 'cleared', took: [me, partnerHere ? partner : undefined].flatMap((h) => (h ? [h.memberId] : [])), bundle: { mats: { 'spare-line': 1 } } })
            .then(async (r) => { if (r.joint) await rpgMoments.jointAct(`run.${runId}`, 'rpg-battle'); return { xp: r.xp, duplicate: r.duplicate }; }))}
        >Finish</Button>
      </Stack>
    </Card>
  );
}

function Kettle(): ReactNode {
  const pair = useSealedPair<string>('kettle.demo');
  return (
    <Stack gap={2}>
      <p data-testid="kettle">{`${pair.status} ${pair.theirs ?? 'nothing yet'}`}</p>
      <p data-testid="draft">{pair.mine?.payload ?? 'no draft'}</p>
      <Button onClick={() => pair.draft('half a thought')}>Start an answer</Button>
      <Button onClick={() => say(pair.lock(`answer of ${window.rpgSave?.read.me()?.slice(-4)}`))}>Seal an answer</Button>
    </Stack>
  );
}

function Bench(): ReactNode {
  const { campaign } = useCampaign();
  const party = useParty();
  const steps = useSteps();
  const expedition = useExpedition();
  const reach = useReachable();
  const items = useItems({ ownerId: window.rpgSave?.read.me() ?? '' });
  const yarn = useYarn({ limit: 8 });
  const notices = useReceipts({ kinds: ['notice'] });
  // what really arrived in this partner's inbox, and what still asks for something
  const { items: inbox } = useInbox();
  const spots = inbox.filter((i) => i.title === STRINGS['notice.together.title']);
  const asks = (['together', 'vote', 'two-key', 'plan'] as const).filter((k) => inbox.some((i) => !i.readAt && i.title === STRINGS[`notice.${k}.title`]));
  if (!party.me) return <Screen title="Bench" back={false}><HeroMaker /></Screen>;
  return (
    <Screen title="Bench" back={false}>
      <Stack gap={4}>
        <Card>
          <p data-testid="party">{[party.me, party.partner].map((h) => h?.name ?? 'Fray').join(' and ')}</p>
          <p data-testid="level">{`level ${party.level}, ${campaign?.partyXp ?? 0} xp`}</p>
          <p data-testid="steps">{`${steps.banked} Steps${steps.freeNow ? ', free now' : ''}`}</p>
          <p data-testid="items">{`${items.length} items`}</p>
          <p data-testid="notices">{`${notices.length} notices`}</p>
          <p data-testid="inbox">{`${spots.length} together`}</p>
          <p data-testid="asks">{asks.length ? asks.join(' ') : 'nothing asked'}</p>
        </Card>
        {campaign && !expedition && (
          <Button onClick={() => say(rpg.startExpedition({ chapterId: campaign.chapterId, index: 0, kind: 'short' }))}>Set out</Button>
        )}
        {expedition && !reach.openRunId && (
          <Section title={`After ${expedition.path.length}`}>
            <Stack gap={2}>
              {reach.nodes.map((n, i) => <Button key={n.id} variant="secondary" onClick={() => say(rpg.openNode(expedition.id, n.id))}>{`Way ${i + 1}: ${n.kind}`}</Button>)}
              <p data-testid="votes">{`${reach.myVote ? 'mine in' : 'mine open'}, ${reach.partnerVoted ? 'theirs in' : 'theirs open'}`}</p>
            </Stack>
          </Section>
        )}
        {reach.openRunId && <Moment runId={reach.openRunId} />}
        <Kettle />
        <ul aria-label="The Yarn">{yarn.map((y) => <li key={y.id}>{y.kind}</li>)}</ul>
      </Stack>
    </Screen>
  );
}

function App(): ReactNode {
  const { me } = useSession();
  if (!me) return <p>Signed out</p>;
  window.rpgSave = theKit();
  return <RpgGate whenNone={<Screen title="Bench" back={false}><HeroMaker /></Screen>}><Bench /></RpgGate>;
}

createRoot(document.getElementById('root')!).render(<StrictMode><UiRoot /><App /></StrictMode>);
