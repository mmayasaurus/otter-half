// Dev builds only (spec 11.6): the two galleries, a ready-made Tender, the home card, and a walk along the path without the screens that play it.
import { useEffect, useRef, useState } from 'react';
import { useNav } from '@/core/nav';
import { db, newId, useMe } from '@/core/sdk';
import { Button, Card, Screen } from '@/core/ui';
import { WorldArtGallery } from '@/kits/rpg-art-world';
import { defaultLoadout, knownSkillsAt, loadIndex } from '@/kits/rpg-content';
import type { CallingId, HeroBuild } from '@/kits/rpg-engine';
import { COLLECTIONS, rpg, useCampaign, useExpedition, useParty, useReachable } from '@/kits/rpg-save';
import type { RunDoc } from '@/kits/rpg-save';
import { RpgUiGallery } from '@/kits/rpg-ui';
import { useTodayItem } from './today';
import Widget from './Widget';

const PAIR: { name: string; calling: CallingId; main: HeroBuild['look']['palette']['main'] }[] = [
  { name: 'Mo', calling: 'whipcord', main: '#7A5236' }, { name: 'Pip', calling: 'kelpwright', main: '#8A8D93' },
];

async function seed(second: boolean): Promise<void> {
  const index = await loadIndex([]);
  const ids = (kind: string): string[] => (index.all(kind) as { id: string }[]).map((d) => d.id);
  const { name, calling, main } = PAIR[second ? 1 : 0]!;
  await rpg.createHero({
    name, calling, origin: ids('origin')[0]!, temperaments: [ids('temperament')[0]!, ids('temperament')[1]!],
    look: { kin: 'otter', fur: 'plain', face: 'plain', ears: 'round', tail: 'plain', palette: { main, accent: '#E9D3B4', trim: second ? '#5A4A8A' : '#2F7F86' } },
    traits: { brawn: 1, finesse: 1, wits: 1, heart: 1 }, knownSkillIds: knownSkillsAt(index, calling, 1), skillIds: defaultLoadout(index, calling, 1),
  });
}

function Seed() {
  const nav = useNav();
  const { campaign } = useCampaign();
  const { me, partner } = useParty();
  const begun = useRef(false);
  const second = campaign !== null && partner !== undefined;
  useEffect(() => {
    if (me) nav.go('/', { replace: true });
    else if (!begun.current) {
      begun.current = true;
      void seed(second);
    }
  }, [me, second, nav]);
  return <p className="p-6">Seeding a Tender.</p>;
}

function Walk() {
  const nav = useNav();
  const me = useMe();
  const { campaign } = useCampaign();
  const { partner, partnerHere } = useParty();
  const expedition = useExpedition();
  const { nodes, openRunId } = useReachable();
  const [said, setSaid] = useState('ready');
  const act = (name: string, work: () => Promise<unknown>) => (
    <Button
      block variant="secondary" data-testid={`walk-${name}`}
      onClick={() => {
        setSaid('working');
        work().then(() => setSaid(`done ${name}`), (e: unknown) => setSaid(`failed ${String(e)}`));
      }}
    >
      {name}
    </Button>
  );
  const finish = async (runId: string): Promise<void> => {
    const run = db.get<RunDoc>(COLLECTIONS.runs, runId)!.data;
    // no battle screen here, so the fight is written down as over
    if (['untangle', 'knotty', 'snarl'].includes(run.kind)) {
      await db.merge(COLLECTIONS.runs, runId, { battle: { phase: 'done', round: 3, real: [me.id], state: { outcome: 'settled', tether: 0, units: [] } } });
    }
    await rpg.finishRun(runId, { result: 'cleared', bundle: { mats: { 'spare-line': 1 } }, took: [me.id], yarn: { band: 'flourish', trait: 'wits', total: 14 } });
  };
  const chapterId = campaign?.chapterId ?? 'ch0';
  const legs = campaign?.expeditionsDone[chapterId] ?? 0;
  return (
    <Screen title="Walk" subtitle={`${chapterId} · ${partner ? 'two' : 'one'} · ${expedition?.path.length ?? 0} behind`}>
      <div className="flex flex-col gap-3">
        <p data-testid="walk-said">{said}</p>
        <p data-testid="walk-settings">{campaign ? `${campaign.settings.tuning}, ${campaign.settings.openTable ? 'open' : 'sealed'} table` : 'none'}</p>
        <p data-testid="walk-here">{partnerHere ? 'both here' : 'on my own'}</p>
        <p data-testid="walk-next">{openRunId ? 'run open' : nodes.map((n) => n.kind).join(' ') || 'nowhere'}</p>
        {act('set-out', () => rpg.startExpedition({ chapterId, index: legs, kind: chapterId === 'ch0' ? 'short' : 'story' }))}
        {act('sworn', async () => {
          const run = db.list<RunDoc>(COLLECTIONS.runs).find((r) => r.data.defId === 'ch0-sworn-in');
          await rpg.finishRun(run!.id, { result: 'cleared', bundle: { flags: { signed: 1 } }, took: [me.id] });
        })}
        {act('open', async () => { if (expedition && nodes[0]) await rpg.openNode(expedition.id, nodes[0].id); })}
        {act('finish', async () => { if (openRunId) await finish(openRunId); })}
        {act('tie', () => rpg.tieLine(chapterId))}
        {act('star', () => rpg.nameStar('ch0', 'Biscuit'))}
        {act('grow', () => rpg.grant({ xp: 900 }, `hub-dev.${newId()}`))}
        <Button block onClick={() => nav.go('/')}>To the hub</Button>
      </div>
    </Screen>
  );
}

/** What the app's home screen gets from this feature: the card and the line for today. */
function AppHome() {
  const item = useTodayItem();
  return (
    <Screen title="On the app's home">
      <div className="flex flex-col gap-4">
        <Card data-testid="home-card"><Widget /></Card>
        <p data-testid="home-today">{item ? `${item.icon} ${item.label} (${item.state})` : 'nothing'}</p>
      </div>
    </Screen>
  );
}

export default function Dev({ path }: { path: string }) {
  if (path === '/kit') return <RpgUiGallery />;
  if (path === '/art') return <WorldArtGallery />;
  if (path === '/dev/home') return <AppHome />;
  return path === '/dev/walk' ? <Walk /> : <Seed />;
}
